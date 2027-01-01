"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { waitingWords } from "./waiting-words";
import { BellRing, Bot as BotIcon, Check, ChevronLeft, ChevronRight, Plus, Shuffle, X } from "lucide-react";
import { OptionsButton } from "../ui/options";
import { Hearts } from "../ui/hearts";
import { CaptainDoor, CaptainTag } from "../ui/captain";
import { FitLine, FitName } from "../ui/fit-line";
import { epName, inShowWords, yourTeam, epTitle } from "@/lib/game/show-words";
import { FORGET, missedMove, WE_GUESSED } from "@/lib/game/due-words.js";
import { chipsOf, type PageModel, type StripM } from "@/lib/game/game-page/model";
import { has } from "@/lib/game/game-page/compile";
import { timesWords } from "@/lib/game/game-plays";
import type { GameView } from "@/lib/game/game-view";
import { awardsOf, bestWords, firstName, glanceOf, goneBefore, guessedAt, nothingIn, num, ord, pickedOf, playsOf, plural, recordWords, seasonWinnerOf, signed, tabsOf, TO_COME, type GlanceM, type GPerson, type TabKey } from "@/lib/game/glance";
import { comingTime, lockTime } from "../clock";
import { whoAt } from "@/lib/game/next-up";
import { headerWords, howWonWords, lastedWords, livesWords, placeWords, poolSeat, standingWords, type PoolSeat } from "@/lib/game/pool-words";
import { Tally, type TallyItem } from "../ui/tally";
import { episodesOf } from "./use-show";
import { runOn } from "./moves-run-store";
import { bestLineup, finishLine, slotsOf } from "./season-story";
import { type LeagueRoles, moves as write, nudges, useAfterSave, useNudgeable, useCouchGames, useGameQuestions, type LeagueTwist, type WaiverWeek } from "../data";
import { JoinStart } from "../couch/join-game";
import { Arrivals } from "../couch/ready/arrivals";
import { SendGame } from "../couch/ready/send-it";
import { useMeMaybe } from "../session";
import { toast } from "../ui/toast";
import { NavLink, useCameFromAddress } from "../nav";
import { paths } from "../routes";
import { Btn, BtnLink } from "../ui/parts";
import type { ShowData } from "../screens/show-space";
import { kickerOf, LEAGUE_STEPS } from "../ui/title-card";
import { BingoNight, CardResultLine, MyCard } from "./bingo";
import { AheadRow, bestLately, latelyOf, MovesInPlace } from "./dock";
import { Backdrop, InPlaceQuestions, Notes, OptionalLine, SeasonGrid, Stages, Strip, TwistChooser } from "./game-page-parts";
import type { Door, DrillState } from "./game-sheets";
import { GameTitleCard } from "./game-title";
import { EpisodeGames, waiverLine, WeekGames } from "./game-week";
import { openMove } from "./moves";
import { savers } from "@/lib/game/finale-need";
import { answerWords, CallsBoard, idsOf, QuestionsBody, rankingOf, RankingRows, offReason, rowsFit, SeasonCalls, SheetResultRow, SheetRows, StillInPlay, verdictLine, verdictWords } from "./questions";
import { CallResultLine, CallRows, CallsSaid, type CallTarget } from "./calls";
import { Face } from "./parts";
import { YourAnswers } from "./your-answers";
import { BookTag, isBookGame } from "./story/book-tag";
import { StoryInline } from "./story/page";
import { onlyStory } from "./story/open";
import { PersonTile, ScoreSpark, Spark, useLook } from "./people-look";
import { scoringWeeks, splitWords } from "@/lib/game/player-scoring";
import { othersWords, predictionsOf, teamSeasonOf } from "@/lib/game/team-season";
import { poolSeasonOf, pointsSeasonOf, type PickSeason } from "@/lib/game/pick-season";
import { RaceChart, raceTone } from "../sports/race-chart";
import { raceWords, seasonRaceOf } from "@/lib/sports/race";
import type { WeekCard } from "./this-week";
import { AgainRow, finalLine } from "./whats-on";
import { StatTable } from "../stats/stat-table";
import type { DraftGame } from "@/lib/game/draft-view";
import { oneGame } from "./this-week";
import { RulePics, rulePicsOf, WhoIsIn } from "./first-look";
import { BeforeLine, EndCard, FinaleCard, WhoIsInTab } from "./life-cards";
import { glanceLead, glanceLife } from "@/lib/game/modules";
import { nameAlone } from "@/lib/game/spans";
import { fewerWords, headLine, reachedAt } from "@/lib/game/page-parts";
import { ScrubStep, ThenRows } from "./scrub";
import { GroupTag } from "./night-parts";
import { ChangedPart, CutsPart, EpisodesWonPart, GoalsNight, GoalsSeason, MarketHoldings, MarketNight, RaceTrack, SlotsPart, stageLinesOf, StagesPart, stageStepsOf, TeamCards, TogetherPart, WhoHolds, WorthChart } from "./own-part";
import { LEVEL_WORDS, playoffRun, runWords } from "@/lib/game/playoff-runs";
import { AuctionDraftTab, CardStrip, OutlastNight, OutlastStandings, outlastOf, BountyPanel, PairSlotPanel, SlotRows, TwistLater, RoleLine, episodeTimes, OneEpLine, BotSeason, botTally, StagedStandings, StageLine, StageRail, stagesOf, BlindDraftTab, DraftBoardTab, DraftLine, draftOn, DraftRoomLink, SnakeDraftTab, championsOf, FinalePanel, FinalLine, FinalTab, finaleAhead, finaleNext, KeptBoard, RunSheet, useFinalePicks, WaiverBlock, X2, YourSeasonPicks } from "./league-moments";
import { someNamed, teamNamed } from "@/lib/game/people-named";
import { twistWhy } from "@/lib/game/move-words";
import { aheadWords } from "@/lib/game/level-split";
import { AloneSeason, isAlone, YoursOnTheShow } from "./alone-season";
import { hasTooWords, ReplacementsDoor, SwapDoor, TurnCard, useOwnTurn } from "./replace/on-team";
import { placesIn } from "./replace/turn";
import { hasScoring, useScoringPage } from "./scoring-page";
import { CapEnd } from "./cap/end";
import { CapFoot, CapHome, type CapPageProps } from "./cap/home";
import { whoOf } from "./cap/parts";
import { CapPrices } from "./cap/prices";
import { ruleWords } from "@/lib/game/cap/page";
import { rightIds } from "@/lib/game/right-ids";
import { isDuel, MatchupHome, onPaperNow, SeasonTab, type Locks } from "./matchup/page";
import { WatchOrSeen } from "./next-watch";
import { teamFrom, TeamSheet } from "./pace-plate";
import { seasonTail } from "@/lib/game/season-name.js";

// The game page as a fantasy league page, yours first (docs/design-round/game-page-league.md; show-games-build.md, slice 1; the mock's
// leaguePage2, mineTab, castawaysTab2): the shape Sleeper, ESPN, Yahoo and FPL share. A header with the game's name and its kind in two
// words, your line under it ("6th of 6 · 3.5 pts · 2 pts to catch Alex"), How to play and ⋯; an alert only when you're behind (with
// today's reveal); pill tabs named by job and generated from the game (glance.ts tabsOf), yours first with the one yellow dot when a
// move is due; then everyone's results (Scores, Matchup, Picks, Answers, The couch), Standings (the ladder, then the season grid) and
// Castaways (the stats table). Familiar navigation; the new ideas live inside the tabs. Everything today's page had keeps a home here
// (show-games-build.md, "Nothing today's page has is lost"): where the mock doesn't draw it, today's component, unchanged, in today's
// order. A tab is replaced in history (?tab=), never pushed: Back leaves the page. Show games only: a sport's game keeps today's page.

export interface LeagueProps {
  show: ShowData;
  g: GameView;
  /** The game this episode is read from: a game in stages' stage being played now, else the game. */
  wg: GameView;
  m: PageModel;
  wm: PageModel;
  strip: StripM;
  week: WeekCard | null;
  /** Your move as the Games tab's card says it (its kind), for which of today's strips a state still needs. */
  moveKind: string | null;
  drill: DrillState;
  runs: boolean;
  onBack: () => void;
  onMenu: () => void;
  art: { src: string | null; colour: string | null; position: string | null };
  /** Today's reveal, for the behind alert's button: its words, its action, its note. */
  /** The behind card's reveal; at your own pace, the episode's move first while it's undone (`move`, with until when under it) or a line about it
   *  (`made`: it's in, with Change while it can be; it closed with nothing in; somebody else has something to do first): round e3b, the reveal. */
  reveal: { /** Its results so far are the early ones. */ early: boolean; busy: boolean; go: () => void; move?: { label: string; go: () => void; line: string | null } | null; made?: { label: string; go: (() => void) | null } | null } | null;
  news: boolean;
  firstVisit: boolean;
  waivers: WaiverWeek | undefined;
  twist: LeagueTwist | null;
  stage: GameView | null;
  stageDone: GameView[];
  onAway: (away: boolean) => void;
  /** On the couch, playing none of it (slice 3): nobody is you, the first tab is Join. */
  watcher?: boolean;
  /** The game's draft (today's draft read), when it has one: while it's on, the page leads with it (slice 4). */
  draft?: DraftGame | null;
  /** A secret role (the roles read), when the game has one (slice 6). */
  roles?: LeagueRoles | null;
}

const when = (iso: string) => lockTime(Date.parse(iso));
/** At your own pace, a game whose first episode for you is further on than the next one you've to watch. */
const aheadOfThem = (wg: GameView): wg is GameView & { from: number } => !!wg.ownPace && typeof wg.from === "number" && wg.from > wg.through + 1;
/** A bank's number, whole with a thousands comma (lane 5, C25). */
const whole = (x: number) => Math.round(x).toLocaleString("en-US");

/** What comes first in a game with nothing to set yet: a trivia round about an episode opens once you've watched it; else the first
 *  move opens before its first episode. */
function firstOf(wg: GameView, show: ShowData): { title: string; line: string } | null {
  const from = typeof wg.from === "number" ? wg.from : (show.upNext?.number ?? 1);
  const ep = (n: number) => epName(show.words, n, "short");
  // Lane 5, C16: a move of this game's that's open (the strip over this tab draws it) is never "Nothing open".
  if (show.moves.some((m) => m.leagueId === wg.leagueId)) return null;
  // Joined further on than the game has got to: their first is theirs, once the episodes before it have their results. (With none before it to watch it's
  // just the start: it said "once you've watched Ep 0".)
  if (aheadOfThem(wg)) return { title: `You start with ${ep(wg.from)}`, line: wg.catchUp ? `Your first move opens once you've watched ${ep(wg.from - 1)}` : `It opens as soon as the results before it are in` };
  // Round e3b: past the first results (a seat behind, playing together, once every move has locked), never "your first move opens".
  // No explaining (the main session, 2026-12-20): when the next episode is, or nothing more.
  if (wg.through >= 1) return { title: "Nothing open right now", line: show.upNext?.airAt ? `${ep(show.upNext.number)} airs ${comingTime(Date.parse(show.upNext.airAt))}` : "" };
  const trivia = wg.page.questions.some((q) => q.control === "trivia");
  if (trivia) return { title: `First round: questions about ${ep(from)}`, line: `They open once you've watched it, the same for everyone` };
  return { title: `Nothing to set yet`, line: `Your first move opens before ${ep(from)}` };
}

export function LeaguePage(p: LeagueProps) {
  const me = useMeMaybe();
  const { show, wg } = p;
  const gl = glanceOf(wg, { next: show.upNext?.number ?? null, watcher: !!p.watcher });
  // (One whose last episode you've seen waits on its answers, never on you: docs/PLAN-story-games.md.)
  const behind = !!p.reveal && (p.week?.tone === "behind" || p.week?.tone === "early") && !(wg.toGet && wg.to !== null && wg.through >= wg.to);
  // Over (slice 4, the lifecycle's Final): the first tab is Final, the header's line the result. Someone behind keeps the behind state
  // (their copy isn't over until they've seen the finale). A watcher too (lane 1 part 5): the look-in, never Join once it's over.
  const final = wg.over && !behind;
  // Where it is in its life, for the person looking (modules.ts lifeOf): its lifecycle card above the tabs, in the lead's place
  // (docs/design-round/l1-lifecycle-shape.md).
  const life = glanceLife(gl, wg, episodesOf(show) || null).life;
  const archived = !!wg.archived;
  // A draft (slice 4): Draft · Board · Castaways for a snake, Draft · Castaways for a blind draft; Standings sits out until Ep 1 counts.
  const drafting = !p.watcher && !wg.cap && draftOn(p.draft) ? p.draft : null;
  // A one-episode game (slice 5): no Standings (one episode's standings are its result: the results tab, then Final).
  const oneEp = oneGame(wg);
  // The lifecycle card (lane 1 part 5): before the start, the finale next, or the end card once it's over (a game of one keeps its Final).
  const before = life === "before" && !drafting && !oneEp;
  const endCard = final && !oneEp && !wg.cap && (gl.field.length > 1 || !!wg.coop?.result);
  const lifeCard = before ? "before" : endCard ? "end" : wg.cap ? null : life === "final" && !drafting && !behind ? "finale" : null;
  // Before its one episode, its results tab is everyone's picks (the mock's state-oneep): Scores once the episode counts.
  const oneEpBefore = oneEp && wg.through < (wg.from ?? 0);
  // A stage's draft once an earlier stage has counted (the merge's draft): the game's Scores and Standings stay beside the Draft.
  const counted = !!drafting && p.g.plays.kind === "staged" && p.stageDone.length > 0;
  // On a show whose people are teams, yours are "My teams" and everybody in it "All teams": "Teams" beside "Who's in" read as either.
  const peopleTab = yourTeam(show.words) === "teams" ? "All teams" : show.words.peopleTab;
  const tabs = drafting
    ? [{ key: "mine" as TabKey, label: "Draft" }, ...(drafting.kind === "snake" ? [{ key: "board" as TabKey, label: "Board" }] : []), ...(counted ? [{ key: "scores" as TabKey, label: "Scores" }, { key: "standings" as TabKey, label: "Standings" }] : []), { key: "castaways" as TabKey, label: peopleTab }]
    : tabsOf(gl, wg)
        // Once over, Final is the final standings (the end card says the rest): no Standings tab beside it.
        .filter((t) => !(oneEp && t.key === "standings") && !(endCard && t.key === "standings"))
        // Its people by the show's own word, as the show's tab beside it says them ("Players" on The Traitors, "Cast" on Below Deck).
        .map((t, i) => (t.key === "castaways" ? { ...t, label: peopleTab } : t.label === "My team" ? { ...t, label: `My ${yourTeam(show.words)}` } : final && i === 0 ? { ...t, label: "Final" } : oneEpBefore && t.label === "Scores" ? { ...t, label: "Picks" } : before && t.key === "standings" ? { ...t, label: "Who's in" } : t));
  // Head to head between two lineups (matchup/page.tsx): who you've got is what a week's about, so it's first and where the page opens; the move keeps its
  // yellow dot on your team. Its standings are the season: everybody's games, and yours.
  const duel = !drafting && isDuel(wg);
  if (duel) {
    const at = tabs.findIndex((t) => t.key === "standings");
    if (at >= 0 && !before) tabs[at] = { ...tabs[at], label: "Season" };
    if (!final && !p.watcher) tabs.sort((a, b) => Number(b.key === "matchup") - Number(a.key === "matchup"));
  }
  // "Three people for $100. Change one each episode." (cap/home.tsx): your three, the night they had and everybody else are one page, with what everybody has cost beside it.
  const cap = wg.cap;
  if (cap) {
    const scores = tabs.findIndex((t) => t.key === "scores"), people = tabs.findIndex((t) => t.key === "castaways"), prices = { key: "prices" as TabKey, label: "Prices" };
    tabs.splice(people, p.watcher ? 1 : 0, prices);
    if (!p.watcher) tabs.splice(scores, 1);
  }
  const home = tabs[0].key;
  const results = cap && !p.watcher ? home : tabs.find((x) => ["scores", "picks", "answers", "matchup", "couch"].includes(x.key))?.key ?? tabs[1]?.key;
  const [tab, setTabState] = useState<TabKey>(() => {
    if (typeof window === "undefined") return home;
    const asked = new URL(window.location.href).searchParams;
    const t = asked.get("tab") as TabKey | null;
    if (t && tabs.some((x) => x.key === t)) return t;
    // Opened from an episode (`?ep=5`, paths.gamePage): that episode's results, wherever this game keeps them.
    return asked.get("ep") && results ? results : home;
  });
  // Opened from a person (`?who=`): you and them, over the page.
  const { drill } = p;
  const who = useRef(typeof window === "undefined" ? null : new URL(window.location.href).searchParams.get("who"));
  useEffect(() => {
    const id = who.current;
    who.current = null;
    if (id && gl.field.some((x) => x.playerId === id && !x.you)) drill.open({ kind: "you-them", playerId: id });
  }, [gl.field, drill]);
  // A tab replaces history (the tab bar's rule: Back leaves the page), and the address keeps it for a reload.
  const setTab = (t: TabKey) => {
    setTabState(t);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("ep");
      url.searchParams.delete("who");
      if (t === home) url.searchParams.delete("tab");
      else url.searchParams.set("tab", t);
      window.history.replaceState(window.history.state, "", url);
    } catch {
      // (No history to write: the tab still changes.)
    }
  };
  const on = tabs.some((x) => x.key === tab) ? tab : home;
  const staged = p.g.plays.kind === "staged";
  // Come here from the page before you start watching (its Change): that's what's next, so the way on goes back to it.
  const from = paths.watchOf(useCameFromAddress(), show.header?.seasonId ?? "");
  const starting = from === null || (from > 0 && from <= (show.seenThrough ?? 0)) ? null : from || (behind ? wg.through + 1 : (show.upNext?.number ?? wg.through + 1));
  // (Only an empty place is ever due where there's a change to be had: the change is an offer.)
  const due = cap ? !p.watcher && (cap.turn?.owed ?? 0) > 0 : drafting ? (drafting.kind === "snake" ? drafting.clock?.playerId === drafting.you : !!drafting.you && !drafting.locked.includes(drafting.you)) : !final && (gl.now.state === "due" || p.strip.due);
  const capPage: CapPageProps | null = cap ? { show, g: wg, cap, who: whoOf(wg), onCast: (id) => drill.open({ kind: "cast", id }) } : null;
  const capAll = (
    <button type="button" data-cap-all onClick={() => setTab("standings")} className="nd-press flex min-h-[52px] w-full items-center justify-between border-t border-border px-3 text-body font-semibold">
      All {wg.table.length}
      <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
    </button>
  );
  return (
    <div data-league-page={wg.leagueId} data-league-tab={on} className={cap ? "flex min-h-dvh flex-col" : ""}>
      <LeagueHeader {...p} gl={gl} final={final} drafting={drafting} oneEp={oneEp} lifeCard={lifeCard} starting={starting !== null} />
      {/* (Before a draft at your own pace nothing plays, so the page is the draft's, an auction's as a turn-based one's. At live pace the draft may wait on what
          you've to watch, a later stage's above all, and this is the way.) */}
      {cap ? null : behind && !(drafting && wg.pace?.draft) ? (
        <BehindAlert {...p} gl={gl} starting={starting} />
      ) : starting !== null && (
        <div className="mx-4 mt-2.5">
          <BackToStart show={show} n={starting} yellow={!due} go={p.onBack} />
        </div>
      )}
      {/* Before the start (part 6: the card folded into the plate, type-intent.md): when it starts and who's in, a door to Who's in. */}
      {lifeCard === "before" && <BeforeLine show={show} wg={wg} onWho={() => setTab("standings")} />}
      {!p.watcher && !final && <Arrivals leagueId={p.g.leagueId} seats={p.g.table.flatMap((r) => (r.userId && !r.bot ? [{ userId: r.userId, name: r.name }] : []))} me={me?.id ?? null} />}
      {lifeCard === "finale" && (
        <div className="mx-4 mt-3">
          <FinaleCard show={show} wg={wg} gl={gl} />
        </div>
      )}
      {lifeCard === "end" && (
        <div className="mt-3">
          <EndCard show={show} wg={wg} gl={gl} archived={archived} />
        </div>
      )}
      <div className={`mx-4 ${cap ? "mt-1" : "mt-4"}`}>
        <div role="tablist" aria-label="This game" className="flex w-full justify-between gap-1 overflow-x-auto overflow-y-hidden rounded-[3px] bg-card p-[3px] [scrollbar-width:none]">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={t.key === on}
              data-league-tab-button={t.key}
              onClick={() => setTab(t.key)}
              // 36px drawn, a 44px target (the 4px above and below are the strip's own padding: piece 6's critique).
              className={`nd-press type-tab relative h-9 flex-auto whitespace-nowrap rounded-[2px] px-2.5 max-[359px]:px-1 ${cap ? "max-[379px]:px-1.5" : ""} before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] ${t.key === on ? "bg-foreground/[0.14] text-foreground shadow-[inset_0_2px_0_var(--foreground)]" : "text-muted-foreground"}`}
            >
              {t.label}
              {/* Only while another tab is open: on its own tab the move's panel holds the yellow (piece 6: one yellow a screen). */}
              {t.key === "mine" && due && t.key !== on && <i aria-label="something due" data-tab-due className="absolute right-1 top-1 size-2 rounded-full bg-chyron-line shadow-[0_0_0_2px_var(--card)]" />}
            </button>
          ))}
        </div>
      </div>
      {/* (The two of you stand on the whole width of the phone.) */}
      <div className={on === "matchup" && duel ? "min-w-0" : "mx-4 mt-3 min-w-0"} role="tabpanel">
        {on === "mine" && drafting && (
          <>
            {drafting.kind === "snake" ? <SnakeDraftTab show={show} wg={wg} d={drafting} /> : drafting.kind === "auction" ? <AuctionDraftTab show={show} d={drafting} /> : <BlindDraftTab show={show} wg={wg} d={drafting} prev={counted ? p.stageDone[p.stageDone.length - 1] : null} />}
            <DraftRoomLink show={show} d={drafting} />
          </>
        )}
        {on === "board" && drafting && <DraftBoardTab d={drafting} onCast={(name) => p.drill.open({ kind: "cast", name })} />}
        {cap && on === "mine" && !p.watcher && (final ? <CapEnd {...capPage!} at={openedAt()} all={capAll} again={wg.to !== null && !archived ? <AgainRow show={show} g={wg} /> : null} /> : <CapHome {...capPage!} at={openedAt()} all={capAll} />)}
        {cap && on === "mine" && !final && !before && p.runs && <ReplacementsDoor show={show} leagueId={wg.leagueId} runs />}
        {cap && on === "mine" && p.watcher && final && <CapEnd {...capPage!} at={null} all={capAll} again={null} />}
        {cap && on === "scores" && <CapHome {...capPage!} at={openedAt()} all={capAll} />}
        {cap && on === "prices" && <CapPrices {...capPage!} />}
        {on === "mine" && !drafting && !(cap && (final || !p.watcher)) && (final ? <FinalTab show={show} wg={wg} gl={gl} drill={p.drill} again={wg.to !== null && !archived && !p.watcher ? <AgainRow show={show} g={wg} /> : null} recap={oneEp ? <RecapLine {...p} gl={gl} second={results ?? "scores"} onTab={setTab} /> : null} standings={endCard ? staged ? <div className="grid gap-3"><StagesPart steps={stageStepsOf(show, p.g, stagesOf(show, p.g))} /><StagedStandings show={show} g={p.g} drill={p.drill} /></div> : <StandingsTab {...p} gl={gl} atEnd onTab={setTab} /> : null} /> : p.watcher ? <JoinTab {...p} gl={gl} faces={!before} /> : <MineTab {...p} gl={gl} second={results ?? "standings"} onTab={setTab} />)}
        {/* At a stage's draft its own episodes haven't started: Scores is the stage just played. */}
        {on === "answers" && seasonCallsGame(wg) ? <CallsTab {...p} gl={gl} /> : !cap && (on === "scores" || on === "picks" || on === "answers") && (counted && !wg.plays.episodes.length ? <ResultsTab {...p} wg={p.stageDone[p.stageDone.length - 1]} gl={glanceOf(p.stageDone[p.stageDone.length - 1], { next: null })} kind={on} /> : <ResultsTab {...p} gl={gl} kind={on} onMine={() => setTab("mine")} />)}
        {on === "matchup" && (isDuel(wg) ? <MatchupHome key={wg.leagueId} show={show} wg={wg} locks={duelLocks(p)} at={openedAt} place={duelDoors(p.drill)} /> : <MatchupTab {...p} gl={gl} />)}
        {on === "couch" && <CouchTab {...p} gl={gl} />}
        {on === "standings" && (before ? <WhoIsInTab show={show} wg={staged ? p.g : wg} gl={staged ? glanceOf(p.g, { next: show.upNext?.number ?? null, watcher: !!p.watcher }) : gl} stages={staged ? stageStepsOf(show, p.g, stagesOf(show, p.g)) : []} lines={staged ? stageLinesOf(show, stagesOf(show, p.g)) : []} drill={p.drill} /> : p.g.plays.kind === "staged" ? <StagedStandings show={show} g={p.g} drill={p.drill} /> : <StandingsTab {...p} gl={gl} onTab={setTab} />)}
        {on === "castaways" && <CastawaysTab {...p} gl={gl} />}
        {/* Nobody but you in it yet: the one thing it's short of, under your move (docs/design-round/first-card-shape.md). */}
        {on === "mine" && !final && !p.watcher && p.g.table.filter((r) => !r.bot).length === 1 && (
          <div className="mt-4">
            <SendGame couchId={show.couch?.id ?? null} leagueId={p.g.leagueId} show={kickerShow(show)} tone="optional" door />
          </div>
        )}
      </div>
      <div className="h-10" />
      {cap && !final && <CapFoot {...capPage!} reveal={behind ? p.reveal : null} starting={starting} onBack={p.onBack} />}
    </div>
  );
}

/** "Below Deck 13". */
const kickerShow = (show: ShowData) => `${(show.header?.show.name ?? "").replace(/\s*\([^)]*\)\s*$/, "").replace(/^The /, "")}${seasonTail(show.header)}`;

// ---------- the header ----------

/** A header button over the art: a dark plate the art shows through (the mock's .back), 40 px drawn in a 44 px target. */
const BAR_BTN = "nd-press relative inline-flex h-10 items-center rounded-[10px] bg-[rgba(11,14,21,.72)] text-body font-bold text-white before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-['']";

function LeagueHeader(p: LeagueProps & { gl: GlanceM; final: boolean; drafting: DraftGame | null; oneEp: boolean; lifeCard: "before" | "end" | "finale" | null; /** Come here from the page before you start watching. */ starting: boolean }) {
  const { show, g, wg, m, gl } = p;
  const waiverNote = waiversNote(p);
  // The tags under the line the header shows (a game in stages: the stage on now's), less what that line says. Filtered against the
  // game's short line, which the header no longer shows, best ball lost "Best 2 count" (its short line said "best 2 count").
  // A game in stages' own line, never the stage's ("a cut every 2" of a game whose second half cuts nobody: lane 8 part 4).
  const staged = g.plays.kind === "staged";
  const line = wg.cap ? ruleWords(wg.cap, yourTeam(show.words) === "teams") : headLine(staged ? g : wg, show.words.episode, staged ? null : (wg.lineup?.fewer?.usual ?? wg.lineup?.slots ?? null), { people: show.words.people.toLowerCase(), group: (show.header?.show.terms?.tribe ?? "group").toLowerCase() });
  // Once it's over nothing is still to count double.
  const chips = staged || wg.cap ? [] : chipsOf(wg.page, line, p.final ? { ...wg.twists, times: null } : wg.twists, show.words.episode).filter(scores).filter((c) => !/^(The cut|Best )/.test(c) && !(p.final && / counts? (double|triple|×)/.test(c)));
  return (
    <header data-game-title className="relative overflow-hidden pb-1">
      <Backdrop art={p.art.src} colour={p.art.colour} position={p.art.position} />
      <div className="relative flex items-center justify-between gap-1.5 px-3 pt-2.5">
        <button type="button" data-game-back onClick={p.onBack} className={`${BAR_BTN} gap-0.5 pl-2 pr-3`}>
          <ChevronLeft className="size-5" aria-hidden />
          {p.starting ? "Back" : "Games"}
        </button>
        <span className="flex items-center gap-1.5">
          <button type="button" data-game-rules onClick={() => p.drill.open({ kind: "league-rules", waiverNote })} className={`${BAR_BTN} px-3`}>
            How to play
          </button>
          <OptionsButton of={nameAlone(g)} data-game-menu-open onClick={p.onMenu} className={`${BAR_BTN} w-11 justify-center`} />
        </span>
      </div>
      {/* On the art. */}
      <div className="dark relative mt-3 text-foreground">
        <GameTitleCard
          kicker={show.header ? kickerOf(show.header.show.name, show.header) : ""}
          name={nameAlone(g)}
          line={line}
          steps={LEAGUE_STEPS}
          // The game's sentence while it hasn't scored for you yet (the spec's "until your first move").
          sentence={p.firstVisit && g.sentence && !wg.cap ? inShowWords(g.sentence, show.words) : null}
          onAway={p.onAway}
          tag={isBookGame(wg) ? <BookTag /> : null}
        />
        {/* Before its first result, the rule it's played by as its pictures (round e2r, R3); else the twists' chips under the kind line. */}
        {p.firstVisit && !wg.cap && !wg.over && p.lifeCard !== "before" && rulePicsOf(wg, p.roles ? { name: p.roles.roles.name, count: p.roles.roles.count } : null).length > 0 ? (
          <RulePics show={show} wg={wg} roles={p.roles ? { name: p.roles.roles.name, count: p.roles.roles.count } : null} onOpen={() => p.drill.open({ kind: "league-rules", waiverNote })} />
        ) : chips.length > 0 && (
          <p data-game-chips className="relative -mt-1.5 flex flex-wrap gap-1.5 px-4 pb-1">
            {chips.map((c) => (
              <span key={c} className="type-kicker rounded-[2px] bg-quiet-tag px-1.5 py-0.5 text-quiet-tag-foreground">
                {c}
              </span>
            ))}
          </p>
        )}
      </div>
      {/* A game in stages (slice 5): the header's line names the stage and your place overall, the stages a rail under it. */}
      {staged && p.lifeCard === "before" ? null : staged && !p.final ? (
        <StageLine show={show} g={g} drafting={p.drafting} />
      ) : (
        <>
          {m.hero.stages && <Stages stages={m.hero.stages} seasonId={show.header?.seasonId ?? ""} />}
          {p.lifeCard === "before" || p.lifeCard === "end" || wg.cap ? null : p.drafting ? <DraftLine d={p.drafting} /> : p.final ? <FinalLine gl={gl} champs={championsOf(wg, gl)} oneEp={p.oneEp ? epTitle(show.words, wg.from ?? wg.through, "short") : null} soloLine={!isAlone(wg) ? null : wg.table.some((r) => r.lives !== undefined) ? lastedWords(poolSeat(wg.table[0], Math.max(1, wg.from ?? 1), wg.through), episodesOf(show) || wg.through).replace(/^./, (c) => c.toUpperCase()) : glanceLead(gl, wg).line} bank={typeof wg.page.facts.bank === "number"} after={typeof wg.page.facts.bank === "number" && wg.you ? <NeverBet show={show} wg={wg} /> : null} /> : wg.waitingOn ? <WaitingLine show={show} wg={wg} /> : p.oneEp && wg.through < (wg.from ?? 0) ? <OneEpLine show={show} wg={wg} /> : p.firstVisit && !wg.over && wg.page.facts.bank == null ? <WhoIsIn show={show} wg={wg} /> : <YourLine {...p} gl={gl} wg={wg} />}
        </>
      )}
      {g.stageOf && <OverallLink show={show} g={g} />}
    </header>
  );
}

/** A castaway's price in a market, its move since the episode before: "$38 · up $4 in Ep 5", "$38 · no change in Ep 5", in words, not arrows (lane 3 part 5: a
 *  game counted in dollars said "6 points · +0 Ep 5" on My team). */
function marketWords(p: { now: number; was: number | null }, ep: string): string {
  if (p.was == null) return `$${p.now}`;
  const d = p.now - p.was;
  return `$${p.now} · ${d > 0 ? `up $${d}` : d < 0 ? `down $${-d}` : "no change"} in ${ep}`;
}

/** A stage's own page: the game it's part of and your place overall, a tap back to it (lane 3 part 4's check: a stage's page led with
 *  "1st · 5.5 points ahead of Riley" where the game that decides the winner had you 4th). */
function OverallLink({ show, g }: { show: ShowData; g: GameView }) {
  const parent = (show.play ?? []).find((x) => x.leagueId === g.stageOf);
  if (!parent) return null;
  const you = glanceOf(parent, { next: show.upNext?.number ?? null, watcher: false }).you;
  return (
    <>
      <NavLink href={paths.gamePage(show.header?.seasonId ?? "", parent.leagueId)} data-stage-overall={parent.leagueId} className="nd-press relative mx-4 mt-1 flex min-h-11 items-center gap-1 text-body-small text-muted-foreground">
        <span className="min-w-0 truncate">
          A stage of <b className="font-semibold text-foreground">{parent.name}</b>
          {you ? ` · ${ord(you.place)} overall` : ""}
        </span>
        <ChevronRight className="size-4 flex-none" aria-hidden />
      </NavLink>
      {/* The game's stages, this one lit (lane 3 part 5: a stage's page had no sense of where it sits in the game). */}
      <StageRail show={show} stages={stagesOf(show, parent)} lit={g.leagueId} className="relative mx-4 mb-1" />
    </>
  );
}

/** A chip the header keeps: a twist that changes what an episode scores. How the game was set up (the draft, waivers, no repeats)
 *  is history or shows where it's owed (games-intent.md §4: "Blind draft · Waivers" meant nothing to a newcomer). */
const scores = (c: string) => /^(Captain|×|Points multiply|Points count|Bounties|The cut|Top scorer|Secret roles|Head starts|Best (ones|\d+) count|Beat the bot|Rollovers|Late joiners)/.test(c) || / counts? (double|triple|×\d)/.test(c);

/** Your line, as ESPN's team header: your place, your total in the game's unit, the nearest goal; head to head your record and who's
 *  next; co-op the couch's lives. Once the game's over (or you're out, or the lineups have locked), the state's own line. */
/** A bank's Final, for a seat that never placed a bet all season (the Drive-by: round e3b's open item): said once, beside its place. */
function NeverBet({ show, wg }: Pick<LeagueProps, "show" | "wg">) {
  const q = useGameQuestions(show.header?.seasonId ?? null, wg.leagueId, null, true);
  const nights = q.data?.bank?.nights ?? [];
  if (!nights.length || nights.some((n) => n.staked > 0)) return null;
  return <span data-never-bet> · you never placed a bet</span>;
}

function YourLine({ show, wg, gl, week }: LeagueProps & { gl: GlanceM }) {
  const you = gl.you;
  // A bank with stakes (round e3b): the answers read's one set of numbers (answers.ts BankView), so the line, the sheet's bank bar and
  // its stake controls can't disagree.
  const bankQ = useGameQuestions(show.header?.seasonId ?? null, wg.leagueId, null, wg.page.facts.bank != null && !!you);
  const bankV = bankQ.data?.bank ?? null;
  const state = wg.over ? finalLine(wg) : week && ["out", "locked", "waiting"].includes(week.tone) ? week.state : null;
  // A tie in words ("Tied 2nd", Home's piece 4); the field's size is the ladder's to show (games-intent.md §5).
  const place = (x: GPerson) => (x.tied ? `Tied ${ord(x.place)}` : ord(x.place));
  // Whether the names someone's tied with wrapped the plate at this width (measured once laid out; then "with 2 others").
  const lineRef = useRef<HTMLSpanElement>(null);
  const [short, setShort] = useState(false);
  let tiedMany = false;
  let bold: ReactNode = null;
  let rest = "";
  // A survival pool (round e3p): standing first, then lasted or the best streak, the seat's hearts as figures; alone the yardstick.
  const pool = you && gl.design.value === "streak" ? poolOf(wg, show) : null;
  const poolMe = pool && you ? (pool.by.get(you.playerId) ?? null) : null;
  let tally: TallyItem[] | null = null;
  // (Nobody's anywhere till something's in: docs/PLAN-story-games.md.)
  if (you && !wg.over && nothingIn(wg)) bold = TO_COME;
  else if (pool && poolMe && you) {
    const first = Math.max(1, wg.from ?? 1);
    const alone = gl.field.length === 1;
    tally = poolTally(poolMe, pool.livesOf);
    if (!wg.over && wg.through < first) {
      const air = show.upNext?.number === first && show.upNext.airAt && !wg.ownPace ? ` · ${comingTime(Date.parse(show.upNext.airAt))}` : "";
      bold = `Scoring starts with ${epName(show.words, first, "short")}${air}`;
      rest = alone ? "Just you" : `${gl.field.length} playing`;
    } else if (wg.over && !alone) {
      const row = wg.table.find((r) => r.playerId === you.playerId);
      bold = [`Finished ${placeWords(row?.rank ?? String(you.place)).replace(/^Tied/, "tied")}`, poolMe.out != null ? standingWords(poolMe) : null].filter(Boolean).join(" · ");
      tally = null;
    } else {
      // A place only where the order is real: someone out below you.
      const row = wg.table.find((r) => r.playerId === you.playerId);
      const real = pool.seats.some((x) => x.out != null && x.playerId !== you.playerId) && poolMe.out == null;
      // A pool with lives leads with them (lane 4, A8): the hearts, then where they put you, never the run.
      if (pool.livesOf && !alone && gl.yet) [bold, rest] = [gl.now.state === "due" && gl.now.title ? gl.now.title : gl.standing, ""];
      else if (pool.livesOf && !alone) ({ bold, rest } = livesWords(poolMe, pool.seats, row?.rank ?? String(you.place), (id) => wg.table.find((r) => r.playerId === id)?.rank));
      else bold = headerWords(poolMe, pool.of, real ? placeWords(row?.rank ?? String(you.place)) : null, alone);
    }
  } else if (gl.design.measure === "hearts" && wg.coop) {
    bold = `${plural(wg.coop.lives, "life", "lives")} left`;
    rest = `of ${wg.coop.of}${gl.field.length === 1 ? "" : ", the couch together"}`;
  } else if (you && wg.gameType === "active-roster" && !wg.over && wg.through < Math.max(1, wg.from ?? 1)) {
    // Before anything has scored (round e3r §3): no place yet; when scoring starts, and who's playing.
    const first = Math.max(1, wg.from ?? 1);
    const air = show.upNext?.number === first && show.upNext.airAt && !wg.ownPace ? ` · ${comingTime(Date.parse(show.upNext.airAt))}` : "";
    bold = `Scoring starts with ${epName(show.words, first, "short")}${air}`;
    rest = gl.field.length > 1 ? `${gl.field.length} playing` : "";
  } else if (isAlone(wg) && wg.page.facts.bank == null && !seasonCallsGame(wg)) {
    // Alone (round e3r §3; every kind of game since lane 7 part 19): the number, and what the game measures it against, never "1st of 1".
    const w = glanceLead(gl, wg);
    bold = w.chip;
    rest = w.fact.charAt(0).toLowerCase() + w.fact.slice(1);
  } else if (you && bankV && !wg.over) {
    // Round e3b: "bank" names one number (R2): the bank in the bold, then the state (bets to place, placed, none yet, empty).
    const d = bankQ.data!;
    const staked = d.questions.filter((q) => q.status === "open" && q.stakeRoom != null).reduce((n, q) => n + (q.mine && typeof q.mine === "object" && Number.isInteger((q.mine as { stake?: number }).stake) ? (q.mine as { stake: number }).stake : 0), 0);
    const ep = d.episode ? epName(show.words, d.episode, "short") : null;
    // (No place before any result: four seats level on 500 read "T1 of 4".)
    bold = gl.field.length > 1 && bankV.nights.length && !gl.yet ? `${place(you)} of ${gl.field.length} · Bank ${whole(bankV.balance)}` : `Bank ${whole(bankV.balance)}`;
    const B = bankV.bonus;
    // Playing together and behind (the user, 2026-12-11: strict stays strict): no bet is yours to place until you've seen the episode
    // before, so the line says what to watch and when the week locks.
    const behindBet = d.questions.some((q) => q.status === "open" && q.stakeRoom != null) ? null : (d.questions.find((q) => q.status === "behind" && q.stakeRoom != null && q.catchUp != null) ?? null);
    rest = B
      ? // Bonus bets each episode (the user, 2026-12-11): the state is tonight's bonus bets, due, some placed, all placed, or the bank's
        // own chips on it; an empty bank still gets them. A week that locked while you were behind says so where its bets would be.
        behindBet && ep
        ? `Watch ${epName(show.words, behindBet.catchUp!, "short")} to bet on ${ep}${behindBet.closesAt ? ` · locks ${lockTime(Date.parse(behindBet.closesAt))}` : ""}`
        : !ep || !d.questions.some((q) => q.status === "open" && q.stakeRoom != null)
          ? bankV.balance <= 0
            ? "Bank empty"
            : ""
          : !staked
            ? // The gap, never the bonus bets again (lane 5's end: My bets' head says them a line below, and "Ep 6" wrapped alone).
              gl.goal || `${whole(B.each)} free chips for ${ep}`
            : bankV.fromBank > 0
              ? `Bets placed · ${whole(bankV.fromBank)} of your bank on ${ep}`
              : B.left > 0
                ? `${whole(B.left)} free chips still to bet`
                : `Bets placed on ${ep}`
      : bankV.balance <= 0 && bankV.onLine <= 0
        ? "Bank empty"
        : bankV.onLine > 0
          ? `${whole(bankV.left)} left · ${whole(bankV.onLine)} on ${staked === bankV.onLine && ep ? ep : "the line"}`
          : bankV.nights.length && !bankV.nights.some((n) => n.staked > 0)
            ? "No bets yet"
            : ep
              ? `Place your bets for ${ep}`
              : "";
  } else if (you && gl.yet) {
    // Nobody's in a place yet (glance.ts nothingYet): what there is for you to do, else where it's got to.
    bold = gl.now.state === "due" && gl.now.title ? gl.now.title : gl.standing;
    rest = gl.goal;
  } else if (you) {
    const v = gl.design.value;
    bold =
      // Lane 2 (l2-shape.md §A, §D): a points race's plate is the lead's line, "Tied 2nd · 1 point behind Jordan" (the total is
      // Standings' and the race's: with it the plate wrapped at 390); head to head's "5th · Riley next · 0 wins, 2 losses, 2 ties".
      // In the playoffs the round says it ("Final · Jordan next"), out of them "Out of the playoffs" (glance.ts's standing).
      (v === "record" && /^(Out |Missed |Final|Semifinal|Quarterfinal|Round \d)/.test(gl.standing)) || /^Your pick to win: /.test(gl.standing)
        ? gl.standing
        : gl.design.goal === "line" && !you.out
          ? gl.standing
        : v === "record" || v === "total" || v === "calls" || v === "lines"
          ? place(you)
        : `${place(you)} · ${v === "streak" ? `best streak ${num(you.value)}` : v === "weeks" ? plural(you.value, "episode won", "episodes won") : v === "worth" ? `worth $${num(you.value)}` : plural(you.value, "point")}`;
    rest = wg.bot ? (botTally(wg) ?? gl.goal) : v === "record" ? (wg.done ? place(you) : [gl.goal, recordWords(you.record)].filter(Boolean).join(" · ")) : gl.goal;
    // Couch teams (lane 2 part 3, W20): your place is your team's, so the plate names your teammates and the team to catch, never a
    // teammate as the one to beat ("1st with Jordan · 1 point ahead of Riley and Sam").
    const tw = teamWords(wg, gl, you.playerId);
    if (tw) [bold, rest] = [tw.bold, tw.rest];
    // A tie names who you're tied with once, in the place itself: "Tied 1st with Riley and Sam · best streak 5".
    const tiedWith = /^tied with (.+)$/i.exec(rest);
    if (you.tied && v !== "record" && tiedWith) {
      // In one order in every game (PFD): the place and the number, then who shares it, so the plate keeps to one line; "with 2 others"
      // once the names would wrap it (piece 6's check: "with Riley and / Sam" at 390).
      const names = tiedWith[1].split(/, | and /);
      rest = short && names.length > 1 ? `with ${plural(names.length, "other")}` : `with ${someNamed(names)}`;
      tiedMany = names.length > 1;
    }
  } else {
    bold = gl.standing;
    rest = gl.goal;
    // Couch teams, for someone who only watches: the team that leads, never one of its people by their own points.
    const T = wg.teams?.set ? [...wg.teams.teams].sort((a, b) => a.place - b.place) : [];
    if (T.length > 1) {
      const by = Math.round((T[0].points - T[1].points) * 10) / 10;
      const lead = teamNamed(T[0].members.map((id) => gl.field.find((x) => x.playerId === id)?.first ?? "someone"));
      bold = `${lead} ${/ team$/.test(lead) ? "leads" : "lead"}`;
      rest = by > 0 ? `by ${plural(by, "point")}` : "level with the next team";
    }
  }
  // The state's line never repeats what the bold already says ("7–2–1 · 3rd · You missed the playoffs", not "· 3rd · 7–2–1" again).
  const said = new Set(String(bold ?? "").split(" · "));
  // A name is never broken at its hyphen ("Drive-" / "by": E3's bots run): a non-breaking hyphen.
  rest = rest.replace(/-/g, "‑");
  // A bye is the news on its own page (lane 2 part 3's critique: "Lineups locked · results when they're in" hid "you sit out Ep 6").
  const bye = /you sit out/.test(rest);
  // Out of the playoffs, the bold says how far and the place ends it: the record is Standings' (lane 7 part 12).
  const stateLine = state && !bye && wg.done !== "playoffs" ? state.split(" · ").filter((x) => !said.has(x)).join(" · ").replace(/-/g, "‑") : null;
  const lineKey = `${String(bold)}|${rest}|${stateLine ?? ""}`;
  // A pool on lives (lane 4 part 5's check: "9 points" a fourth fact, the line broke inside "1 life / ahead"): its hearts (and a used
  // buyback) lead their own line under the place; the points are Standings' rows'.
  const livesLine = tally && tally.some((t) => t.kind === "lives") ? tally.filter((t) => t.kind !== "number") : null;
  // A season call leading the plate ("Your pick to win: Sharonda · still in"): Sharonda's face beside it, so "still in" is hers.
  const winnerId = you && /^Your pick to win: /.test(gl.standing) ? seasonWinnerOf(wg)?.id : null;
  const callFace = winnerId ? (wg.cast.find((c) => c.id === winnerId) ?? null) : null;
  useLayoutEffect(() => {
    const el = lineRef.current;
    if (!tiedMany || short || !el) return;
    // More than one line of the 14.5px type at 1.3: the names wrapped it.
    if (el.getBoundingClientRect().height > 14.5 * 1.3 * 1.6) setShort(true);
  }, [tiedMany, short, lineKey]);
  return (
    // The white rule only on a seat's own plate (white is yours: a watcher's plate is the leader's, PFD 11).
    <div data-your-line className={`relative mx-4 mt-2 flex min-h-[52px] items-center gap-2.5 rounded-none bg-card pr-5 ${you || (gl.design.measure === "hearts" && wg.you) ? "shadow-[inset_0_3px_0_var(--foreground)]" : ""} [clip-path:polygon(0_0,100%_0,calc(100%-14px)_100%,0_100%)] px-3 py-2.5 ${/* A long season's hearts take the line, and their words go under. */ gl.design.measure === "hearts" ? "flex-wrap content-center gap-y-1" : ""}`}>
      {callFace ? (
        <Face src={callFace.photo} name={callFace.name} out={callFace.left && !callFace.won} className="size-[30px] flex-none rounded-[2px] text-detail" />
      ) : (
        you && gl.design.measure !== "hearts" && <PersonTile id={you.userId ?? you.playerId} name={you.name} size={30} you />
      )}
      {gl.design.measure === "hearts" && wg.coop && <Hearts left={wg.coop.lives} of={wg.coop.of} size={18} />}
      <span ref={lineRef} className="min-w-0 text-[14.5px] leading-[1.3] text-muted-foreground">
        {livesLine ? (
          <>
            <b className="block text-row text-foreground">{bold}</b>
            <span data-your-line-lives className="mt-0.5 flex flex-wrap items-center gap-x-1.5">
              <Tally items={livesLine} size="sm" />
              {stateLine ? <span data-your-line-state>{stateLine}</span> : rest ? <span>{rest}</span> : null}
            </span>
          </>
        ) : (
          <>
            <b className="text-row text-foreground">{bold}</b>
            {tally && tally.length > 0 && <Tally items={tally} size="sm" className="ml-1.5" />}
            {stateLine ? <span data-your-line-state> · {stateLine}</span> : rest ? (gl.design.measure === "hearts" ? ` ${rest}` : ` · ${rest}`) : ""}
          </>
        )}
      </span>
    </div>
  );
}

/** A pool decided as far as you've watched, but someone still standing hasn't played to here at their own pace (E3's pool, the user
 *  2026-12-09): who leads, and who still has which episodes to play; the champion waits for them. */
function WaitingLine({ show, wg }: { show: ShowData; wg: GameView }) {
  const { lead, rest } = waitingWords(show.words, wg)!;
  return (
    <div data-your-line data-waiting-on className={`relative mx-4 mt-2 flex min-h-[52px] items-center gap-2.5 rounded-none bg-card pr-5 ${wg.you ? "shadow-[inset_0_3px_0_var(--foreground)]" : ""} [clip-path:polygon(0_0,100%_0,calc(100%-14px)_100%,0_100%)] px-3 py-2.5`}>
      <span className="min-w-0 text-[14.5px] leading-[1.3] text-muted-foreground">
        <b className="text-row text-foreground">{lead}</b>
        {rest ? ` · ${rest}` : null}
      </span>
    </div>
  );
}

/** Back to the page before you start watching, from the game it sent you to. */
function BackToStart({ show, n, yellow, go }: { show: ShowData; n: number; yellow: boolean; go: () => void }) {
  return (
    <Btn tone={yellow ? "must" : "optional"} wide data-back-to-start={n} onClick={go}>
      Watch {epName(show.words, n)}
    </Btn>
  );
}

/** Behind: the next episode to watch, and I've seen it beside it (partway-spec.md: the yellow is what they'll really do next, never the one
 *  that gives it away), which asks and plays its reveal. The page holds at your mark, and this is short so the game stays on the screen. */
function BehindAlert({ show, wg, reveal, onBack, starting }: LeagueProps & { gl: GlanceM; /** Come here from the page before you start watching this episode. */ starting: number | null }) {
  if (!reveal) return null;
  const out = Math.max(show.latestAired ?? 0, wg.through + 1);
  const from = wg.through + 1;
  const left = out - wg.through;
  // Joined from further back than your first episode here: nothing of the game's to see before it.
  const first = wg.ownPace && wg.catchUp && typeof wg.from === "number" && wg.from > from ? wg.from : null;
  const seen = { "data-week-reveal": true };
  return (
    <div data-behind-alert className="mx-4 mt-2.5 grid gap-2 rounded-[12px] bg-card px-3 py-2.5">
      {/* About you, never that they're out (the user, 2026-12-22: "I know that episode 8 is out"); which one is the button's to say. */}
      {starting === null && <span className="flex flex-wrap items-baseline justify-between gap-x-3">
        <b className="text-row">{left} to watch</b>
        <small className="text-detail text-muted-foreground">{reveal.early ? "Early results are in" : left > 1 ? "Results wait until you watch" : "Results wait until you've seen it"}</small>
      </span>}
      {/* Round e3b, the reveal (docs/design-round/e3b-reveal-spec.md): your move for the episode first, while it's still yours (open
          until you start watching), then watching it; once the move's in, watching it is the yellow, with the move's line. */}
      {reveal.move ? (
        <>
          <span>
            <Btn tone="must" wide data-week-move onClick={reveal.move.go}>
              {reveal.move.label}
            </Btn>
            {reveal.move.line && <small className="mt-1 block text-center text-detail text-muted-foreground">{reveal.move.line}</small>}
          </span>
          {starting !== null ? <BackToStart show={show} n={starting} yellow={false} go={onBack} /> : <WatchOrSeen show={show} n={from} yellow={false} onSeen={reveal.go} seen={seen} busy={reveal.busy} />}
        </>
      ) : (
        <>
          {reveal.made && (
            <p data-week-made className="text-body-small leading-snug">
              {reveal.made.label}
              {reveal.made.go && (
                <>
                  {" "}
                  ·{" "}
                  <button type="button" onClick={reveal.made.go} className="nd-press min-h-8 font-semibold underline underline-offset-[3px]">
                    Change
                  </button>
                </>
              )}
            </p>
          )}
          {starting !== null ? <BackToStart show={show} n={starting} yellow go={onBack} /> : <WatchOrSeen show={show} n={from} yellow onSeen={reveal.go} seen={seen} busy={reveal.busy} />}
        </>
      )}
      {first && <small data-behind-first className="text-center text-detail text-muted-foreground">You play from {epName(show.words, first, "long")}</small>}
    </div>
  );
}

// ---------- a watcher's first tab: Join ----------

/** A watcher's first tab (the mock's league-<game>-watch; game-glance.md, "Watchers"): the join itself, in place (BACKLOG 558,
 *  join-game.tsx JoinStart: who's playing, where you are against them, the ways in as their outcomes, your team); ask to, or take
 *  the request back; a game nobody new can join says why. Everything else on the page is the players' own, nobody ringed. */
function JoinTab({ show, g, wg, gl, faces = true }: LeagueProps & { gl: GlanceM; /** Who's playing, unless the before-start card above says it. */ faces?: boolean }) {
  // Joining for the season's last episode alone can't matter in a game ranked over the season (a co-op's couch wins together).
  const last = episodesOf(show) || null;
  const lateFrom = last && wg.page.rank !== "coop" && !oneGame(wg) ? last : null;
  const couchId = show.couch?.id ?? null;
  const q = useCouchGames(couchId, !!couchId);
  const jg = (q.data?.games ?? []).find((x) => x.leagueId === g.leagueId) ?? null;
  return (
    <div data-join-tab>
      <Panel data="join">
        {jg && couchId ? (
          <JoinStart door={couchId} game={jg} inPlace noPlaying={!faces} lateFrom={lateFrom} />
        ) : q.isLoading ? (
          <div aria-busy className="h-[178px] animate-pulse rounded-[3px] bg-secondary" />
        ) : (
          <>
            <b className="type-head block">{gl.now.title}</b>
            <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">{gl.now.sub}</small>
          </>
        )}
      </Panel>
    </div>
  );
}

// ---------- A survival pool in its own terms (round e3p) ----------

/** A pool's seats in last-one-standing order, as pool-words.ts reads them, and the season's length; null for any other game. */
export function poolOf(wg: GameView, show: ShowData): { seats: PoolSeat[]; by: Map<string, PoolSeat>; of: number; livesOf: number | null } | null {
  // Last one standing: a pool with lives (a plain streak pool knocks nobody out, so "still in" would mean nothing there).
  if (!wg.table.some((r) => r.lives !== undefined)) return null;
  const from = Math.max(1, wg.from ?? 1);
  const seats = [...wg.table].sort((a, b) => a.place - b.place).map((r) => poolSeat(r, from, wg.through));
  return { seats, by: new Map(seats.map((x) => [x.playerId, x])), of: episodesOf(show) || wg.through, livesOf: wg.page.facts.lives ?? null };
}
/** A seat's tally: its hearts, its points (the ledger's balance: the user, 2026-12-10) and, once used, its buyback (BACKLOG 455's control). */
export function poolTally(x: PoolSeat, livesOf: number | null): TallyItem[] {
  const items: TallyItem[] = [];
  if (x.lives != null && livesOf) items.push({ kind: "lives", have: Math.max(0, x.lives), of: Math.max(livesOf, x.lives) });
  items.push({ kind: "number", value: String(x.points), unit: x.points === 1 ? "point" : "points" });
  if (x.boughtBack != null) items.push({ kind: "buyback", state: "used", at: x.boughtBack });
  return items;
}

// ---------- My tab: your entry for the upcoming episode, edited in place ----------

function waiversNote(p: LeagueProps): string | null {
  return waiverLine(p.waivers, p.wg, when);
}

function MineTab(p: LeagueProps & { gl: GlanceM; second: TabKey; onTab: (t: TabKey) => void }) {
  const { show, g, wg, gl, m, strip, drill } = p;
  const seasonId = show.header?.seasonId ?? "";
  const n = gl.now;
  // (A secret role is the lineup's own line, a tribe slot its own row.)
  const note = (x: { tag: string }) => x.tag !== "Secret" && !(wg.lineup && /^Group slot/.test(x.tag));
  // Which of today's strips a state still needs (the draft, a card, a call, airing): the move this tab doesn't draw itself.
  // Somebody to replace is drawn here (TurnCard, with its Replace button): the strip over it said the same in a second yellow (the check's cold read,
  // lane 3 part 4: two yellow asks for one move).
  const replaceDrawn = p.moveKind === "waivers";
  // Lane 5, C18: a game scored by the show's calls (Weekly Calls) draws its calls in place, a row a call.
  const callsOwn = gl.design.value === "calls" && !!gl.you && wg.call && wg.call.call === null ? wg.call : null;
  // At your own pace, the episode you're on once you've started it: nothing's asked of you, and what you called is still here to see.
  const callsAt = callsOwn?.episode ?? (gl.design.value === "calls" && !!gl.you && wg.ownPace && wg.catchUp && wg.catchUp.week <= wg.catchUp.latest && wg.catchUp.week >= (wg.from ?? 1) ? wg.catchUp.week : null);
  const callTarget = (episode: number): CallTarget => ({ seasonId, couchId: show.couch?.id ?? null, episode, label: show.header?.show.name ?? "", solo: !show.couch });
  const drawn = (n.editor === "lineup" && !!wg.lineup) || (n.editor === "pick" && !!wg.pick) || (n.editor === "answers" && m.inPlace === "questions") || callsAt != null || replaceDrawn;
  // No team of yours yet, at your own pace: the tab is the team to come, and nothing of a lineup, a bench or who comes in till there is one. The plate over the
  // tabs has the button (`plated`); with nothing aired to watch yet there's no plate, and it's here.
  const teamFirst = !!wg.pace?.team || !!wg.pace?.draft;
  const plated = !!p.reveal && (p.week?.tone === "behind" || p.week?.tone === "early");
  const stripNode = drawn || n.state === "out" || !!wg.pace?.team || (teamFirst && plated) ? null : strip.due || strip.tag === "Draft" ? <Strip strip={strip} g={wg} show={show} className="mb-3" /> : strip.go && !strip.inPlace ? <OptionalLine strip={strip} g={wg} show={show} /> : null;
  const waiver = teamFirst ? null : waiverLine(p.waivers, wg, when);
  // The finale next (its season picks lead or follow), whether or not it counts double (lane 3: an Outlast's "Who wins?").
  const finale = finaleNext(show, wg) || finaleAhead(show, wg);
  // A parlay (slice 6): the game's first, and what its questions are worth on their own (from the answers read).
  const parlay = wg.page.facts.parlays?.[0] ?? null;
  const parlayQ = useGameQuestions(seasonId, wg.leagueId, null, !!parlay);
  const parlayWorth = parlay ? (parlayQ.data?.questions ?? []).filter((q) => parlay.of.includes(q.id)).reduce((s, q) => s + (q.points ?? 0), 0) : 0;
  // Lane 5, C3: a sheet of plain questions reads as rows (questions.tsx SheetRows), its last episode under them (C6), not the recap.
  // Lane 5, C12: a game of season calls (every question asked once) shows its calls and where each stands once they've locked.
  const seasonOnly = seasonCallsGame(wg);
  const sheetQ = useGameQuestions(seasonId, wg.leagueId, null, (m.inPlace === "questions" || seasonOnly) && !parlay && !!gl.you);
  const callsLocked = seasonOnly && !!sheetQ.data && !sheetQ.data.questions.some((q) => q.status !== "closed");
  const rows = !parlay && n.editor === "answers" && m.inPlace === "questions" && rowsFit(sheetQ.data) ? sheetQ.data! : null;
  const bankRows = !parlay && n.editor === "answers" && m.inPlace === "questions" && sheetQ.data?.bank ? sheetQ.data : null;
  const ranking = !parlay && !bankRows && n.editor === "answers" && m.inPlace === "questions" && rankingOf(sheetQ.data) ? sheetQ.data! : null;
  // A sport's week. One you haven't revealed counts too (round e3m): it still has a time.
  const wk = !teamFirst && p.waivers && (p.waivers.stage === "open" || (p.waivers.stage === "processed" && !!p.waivers.run) || p.waivers.revealFirst !== null) ? p.waivers : null;
  const [runOpen, setRunOpen] = useState(false);
  const finalePicks = useFinalePicks(seasonId, wg, finale);
  // A bank (round e3b): the answers read's numbers, for an empty bank's card.
  const bankQ = useGameQuestions(seasonId, wg.leagueId, null, wg.page.facts.bank != null && !!wg.you && !wg.over);
  const bankV = bankQ.data?.bank ?? null;
  const entry =
    wg.pace?.team ? (
      <TeamToPick show={show} wg={wg} button={!plated} />
    ) : wg.pace?.draft ? (
      <TeamToCome show={show} wg={wg} />
    ) : bankV && !bankV.bonus && bankV.balance <= 0 && bankV.onLine <= 0 && !wg.over && n.state !== "out" ? (
      // R4: an empty bank said with what it means, and nothing asked of it (the game's rule: at zero it plays on, with nothing to stake).
      <Panel data="bank-empty">
        <b className="type-head block">Your bank is empty</b>
        <small className="text-detail text-muted-foreground">With nothing to stake you sit out the rest of the season on 0.</small>
      </Panel>
    ) : n.state === "out" && poolOf(wg, show) ? (
      <PoolOutCard {...p} gl={gl} />
    ) : n.state === "out" ? (
      <Panel>
        <b className="type-head block">{n.title}</b>
        <small className="text-detail text-muted-foreground">{n.sub}</small>
      </Panel>
    ) : n.editor === "lineup" && wg.lineup ? (
      <LineupEntry {...p} />
    ) : n.editor === "pick" && wg.pick ? (
      <PickEntry {...p} />
    ) : callsAt != null ? (
      <Panel due={!!callsOwn && callsOwn.open && callsOwn.made < callsOwn.of} data="calls">
        <CallRows
          target={callTarget(callsAt)}
          last={gl.last.ep >= Math.max(1, wg.from ?? 1) ? <CallResultLine target={callTarget(gl.last.ep)} onOpen={() => ((resultsOpenAt = gl.last.ep), p.onTab(p.second))} /> : null}
        />
      </Panel>
    ) : callsLocked ? (
      <Panel data="calls">
        <SeasonCalls d={sheetQ.data!} cast={wg.cast} />
      </Panel>
    ) : !parlay && n.editor === "answers" && m.inPlace === "questions" && !!gl.you && sheetQ.isPending ? (
      // The rows' own loading (C3): four rows at their height, so the old form never flashes first.
      <Panel data="answers">
        <div aria-busy className="grid gap-1.5">
          <div className="h-6 w-2/3 rounded-[2px] bg-secondary" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-[2px] bg-secondary/60" />
          ))}
        </div>
      </Panel>
    ) : bankRows ? (
      // A bank's bets, a row each: the sheet they open is the moves' own (bets.tsx).
      <Panel due={n.state === "due"} data="bets">
        <QuestionsBody place="page" target={{ seasonId, leagueId: wg.leagueId, episode: null, game: wg.name }} d={bankRows} onDone={() => void runOn(show, wg.leagueId)} />
      </Panel>
    ) : ranking ? (
      // Lane 5, C31: a ranking, the rule its head, filled with the likely order, saved when you say.
      <Panel due={n.state === "due"} data="ranking">
        <RankingRows
          target={{ seasonId, leagueId: wg.leagueId, episode: null, game: wg.name }}
          d={ranking}
          lock={lockWords(p).replace(/^Locks/, "locks")}
          onPlayer={(_, name) => drill.open({ kind: "cast", name })}
          last={gl.last.ep >= Math.max(1, wg.from ?? 1) ? <div className="mt-2"><SheetResultRow short target={{ seasonId, leagueId: wg.leagueId, episode: gl.last.ep, game: wg.name }} onOpen={() => ((resultsOpenAt = gl.last.ep), p.onTab(p.second))} /></div> : null}
        />
      </Panel>
    ) : rows ? (
      <Panel due={n.state === "due"} data="answers">
        <SheetRows
          target={{ seasonId, leagueId: wg.leagueId, episode: null, game: wg.name }}
          d={rows}
          lock={lockWords(p).replace(/^Locks/, "locks")}
          rule={wg.coop ? savesWords(wg, gl) : undefined}
          onPlayer={(_, name) => drill.open({ kind: "cast", name })}
          last={
            gl.last.ep >= Math.max(1, wg.from ?? 1) ? (
              <div className="mt-2">
                <SheetResultRow short target={{ seasonId, leagueId: wg.leagueId, episode: gl.last.ep, game: wg.name }} onOpen={() => ((resultsOpenAt = gl.last.ep), p.onTab(p.second))} />
              </div>
            ) : null
          }
        />
      </Panel>
    ) : onlyStory(wg) && !p.watcher ? (
      // "What happens next?" (story/page.tsx): the five you're up to, answered where they are.
      <StoryInline key={gl.through} seasonId={seasonId} leagueId={wg.leagueId} />
    ) : n.editor === "answers" && m.inPlace === "questions" ? (
      <Panel due={n.state === "due"} data="answers">
        <MineHead title={`${epTitle(show.words, n.ep, "short")} · ${parlay ? `${parlay.of.length === 2 ? "two" : parlay.of.length} questions, one parlay` : n.title && n.state === "due" ? n.title : wg.page.facts.bank != null ? "your bets" : "your answers"}`} lock={lockWords(p)} due={n.state === "due"} />
        {/* A parlay (slice 6): what being right on all of it does, then its questions inside one bracket. */}
        {parlay && (
          <p data-parlay className="mt-2.5 flex items-center gap-2.5">
            <span className="type-num grid h-9 min-w-9 place-items-center rounded-[6px] bg-foreground px-1.5 text-num-row text-background">×{parlay.times}</span>
            <span className="min-w-0 text-detail leading-snug text-muted-foreground">
              <b className="block text-row text-foreground">{parlay.of.length === 2 ? "Both" : "All"} right and {parlay.of.length === 2 ? "both count" : "all count"} {parlay.times === 2 ? "double" : `×${parlay.times}`}</b>
              {parlayWorth ? `Up to ${num(parlayWorth * parlay.times)} points instead of ${num(parlayWorth)}` : ""}
            </span>
          </p>
        )}
        {gl.design.measure === "hearts" && wg.coop && <p className="mt-1 text-detail text-muted-foreground">{gl.field.length === 1 ? "You have" : "The couch has"} {plural(wg.coop.lives, "life", "lives")} left. {savesWords(wg, gl)}</p>}
        <div className={parlay ? "relative mt-1 border-l-2 border-foreground/70 pl-3 before:absolute before:-left-0.5 before:top-0 before:w-3 before:border-t-2 before:border-foreground/70 before:content-[''] after:absolute after:-left-0.5 after:bottom-0 after:w-3 after:border-b-2 after:border-foreground/70 after:content-['']" : undefined} data-parlay-bracket={parlay ? "" : undefined}>
          <InPlaceQuestions inPanel seasonId={seasonId} g={g} titledBy={!parlay && n.title && n.state === "due" ? n.title : null} onPlayer={(_, name) => drill.open({ kind: "cast", name })} />
        </div>
      </Panel>
    ) : wg.bingo ? (
      // Lane 5, C23: the card drawn read-only (it's ticked on the watch along), when it plays, the last episode's under it.
      <Panel data="card">
        <MyCard
          target={{ seasonId, couchId: show.couch?.id ?? null, episode: wg.bingo.episode, label: show.header?.show.name ?? "", solo: show.solo }}
          last={gl.last.ep >= Math.max(1, wg.from ?? 1) ? <CardResultLine target={{ seasonId, couchId: show.couch?.id ?? null, episode: gl.last.ep, label: show.header?.show.name ?? "", solo: show.solo }} onOpen={() => ((resultsOpenAt = gl.last.ep), p.onTab(p.second))} /> : null}
        />
      </Panel>
    ) : gl.main === "team" && wg.you ? (
      <TeamEntry {...p} />
    ) : n.title ? (
      <Panel>
        <b className="type-head block">{n.title}</b>
        {n.sub && <small className="text-detail text-muted-foreground">{n.sub}</small>}
      </Panel>
    ) : !wg.over && wg.waitingOn ? (
      // Round e3b: your last episode played, the end waiting on others at their own pace: never "your first move opens".
      <Panel data="season-done">
        <b className="type-head block">Your season&apos;s done</b>
        <small className="text-detail text-muted-foreground">{[bankV ? `Bank ${whole(bankV.balance)}` : null, waitingWords(show.words, wg)?.rest ?? null].filter(Boolean).join(" · ").replace(/^./, (c) => c.toUpperCase())}</small>
      </Panel>
    ) : !wg.over && firstOf(wg, show) ? (
      // Nothing to set yet (round e2r: never a blank tab): what comes first, and when.
      <Panel data="first">
        <b className="type-head block">{firstOf(wg, show)!.title}</b>
        {firstOf(wg, show)!.line && <small className="text-detail text-muted-foreground">{firstOf(wg, show)!.line}</small>}
        {/* Joined from further back: their pick's episodes away, so what there is to do meanwhile (docs/design-round/first-card-shape.md). */}
        {wg.catchUp && aheadOfThem(wg) && (
          <span data-meanwhile className="mt-3 grid grid-cols-2 gap-2">
            <BtnLink href={paths.show(seasonId, "chat")}>Say hello</BtnLink>
            <Btn onClick={() => p.onTab("standings")}>See who&rsquo;s in</Btn>
          </span>
        )}
      </Panel>
    ) : null;
  return (
    <div data-mine>
      {stripNode}
      {/* Somebody of yours is out: your team with the gap in it, and the one yellow (replace/on-team.tsx). */}
      <TurnCard show={show} leagueId={wg.leagueId} wg={wg} />
      {/* A sport's waiver window (slice 4): the block above the lineup, open or run, with who got whom. */}
      {wk && <WaiverBlock show={show} wg={wg} wk={wk} onRun={() => setRunOpen(true)} />}
      {wk && <RunSheet show={show} wk={wk} open={runOpen} onClose={() => setRunOpen(false)} />}
      {/* Anything else of a window's (today's line, opening today's Waivers page). */}
      {waiver && !wk && (
        <NavLink href={paths.showPage(seasonId, "waivers")} data-waiver-line className="nd-press mb-3 flex min-h-12 items-center justify-between gap-2 rounded-[12px] bg-card px-3.5 py-2 text-[14.5px] font-semibold">
          <span>{waiver}</span>
          <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        </NavLink>
      )}
      {/* A pair slot while it's empty (slice 6): a due move, first. */}
      {/* A slot to fill draws its chooser whether or not it's the strip's move (a sooner move can lead the strip); nothing once every slot
          is held or the show has no group to pick. */}
      <PairSlotPanel show={show} wg={wg} />
      {/* The top scorer's twist, for its chooser (slice 5): a due move, first. */}
      {m.inPlace === "twist" && p.twist?.next?.youChoose && !(p.twist.next.choice && wg.lineup) && (
        <section data-mine-panel="twist" data-due={p.twist.next.choice ? "no" : "yes"} className={`mb-3 rounded-[4px] bg-card p-3.5 ${p.twist.next.choice ? "shadow-[inset_0_0_0_1.5px_var(--edge)]" : "shadow-[inset_0_0_0_2px_var(--chyron-line)]"}`}>
          <MineHead title={twistWhy(p.twist.twist, p.twist.next.episode - 1, null, p.twist.next.tied)} lock={p.twist.next.closesAt ? `Locks ${when(p.twist.next.closesAt)}` : ""} due={!p.twist.next.choice} />
          <p className="mt-1 text-detail text-muted-foreground">So you choose {epName(show.words, p.twist.next.episode, "short")}&apos;s twist. It applies to everyone, you too.</p>
          <TwistChooser leagueId={g.leagueId} t={p.twist} words={show.words} inPanel times={episodeTimes(show, wg)} />
          {p.twist.next.closesAt && <p className="mt-2 text-detail text-muted-foreground">No choice by {when(p.twist.next.closesAt)}: no twist.</p>}
        </section>
      )}
      {/* The finale (slice 4): its season picks lead while one is due (a winner who went home), else follow the lineup. */}
      {finale && finalePicks.qs.length > 0 && finalePicks.due.length > 0 && (
        <div className="mb-3">
          {/* One yellow a screen, on the soonest lock (the plan's batch, rule 2): a sooner move due (somebody to replace) keeps this one quiet. */}
          <FinalePanel show={show} wg={wg} gl={gl} picks={finalePicks} quiet={!!strip.due && p.moveKind !== "answers"} onPlayer={(_, name) => drill.open({ kind: "cast", name })} />
        </div>
      )}
      {/* (In a market the trade is the game, so it comes first.) */}
      {wg.market && <SwapDoor show={show} leagueId={wg.leagueId} className="mb-3" />}
      {entry}
      {!wg.market && <SwapDoor show={show} leagueId={wg.leagueId} className="mt-3" />}
      {finale && finalePicks.qs.length > 0 && finalePicks.due.length === 0 && (
        <div className="mt-3">
          <FinalePanel show={show} wg={wg} gl={gl} picks={finalePicks} onPlayer={(_, name) => drill.open({ kind: "cast", name })} />
        </div>
      )}
      {/* Everything else of yours today's page draws, under your entry, in today's order. */}
      <div className="mt-3 grid gap-3 empty:hidden">
        {m.inPlace === "questions" && !(n.editor === "answers") && !(finale && finalePicks.qs.length > 0) && <InPlaceQuestions seasonId={seasonId} g={g} onPlayer={(_, name) => drill.open({ kind: "cast", name })} />}
        {/* Lives and a secret role (only yours); a co-op's hearts are in the header already. */}
        {/* (The secret role's note is the role line under the lineup's head now: slice 6.) */}
        {/* Hearts once a page (A8): a pool's plate carries them, so not again here. */}
        {((m.hero.lives && gl.design.measure !== "hearts" && gl.main !== "ladder") || m.hero.notes.some(note)) && <Notes hero={{ ...m.hero, lives: gl.design.measure === "hearts" || gl.main === "ladder" ? null : m.hero.lives, notes: m.hero.notes.filter(note) }} />}
      </div>
      {wg.over && wg.to !== null && <AgainRow show={show} g={wg} />}
      {/* (A one-episode game before its episode has no last episode of its own.) */}
      {/* A lineup's and a pool's season is one door (piece 6); every other kind keeps its recap row and Week by week. */}
      {(wg.lineup || gl.main === "ladder") && !oneGame(wg) ? (
        <YourSeason {...p} gl={gl} />
      ) : (
        <>
      {!(oneGame(wg) && wg.through < (wg.from ?? 0)) && !rows && !ranking && !seasonOnly && callsAt == null && !wg.bingo && <RecapLine {...p} gl={gl} second={p.second} onTab={p.onTab} />}
      {wg.you && (wg.you.weeks.length > 0 || wg.you.picks.length > 0) && (
        <button type="button" data-week-by-week onClick={() => drill.open({ kind: "person", playerId: wg.you!.playerId, episode: null })} className="nd-press mt-2 flex min-h-12 w-full items-center justify-between px-1 text-left text-[14.5px] font-semibold">
          <span>
            Week by week
            <small className="ml-2 font-normal text-muted-foreground">your sheet</small>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </button>
      )}
        </>
      )}
      {!teamFirst && <ReplacementsDoor show={show} leagueId={wg.leagueId} runs={p.runs} />}
    </div>
  );
}

function Panel({ children, due = false, data }: { children: ReactNode; due?: boolean; data?: string }) {
  return (
    // One yellow on the page (round e3r check: six at once when a move was due): the due card keeps the grey edge; its button holds the
    // yellow.
    <section data-mine-panel={data ?? ""} data-due={due ? "yes" : "no"} className="rounded-[4px] bg-card p-3.5 shadow-[inset_0_0_0_1.5px_var(--edge)]">
      {children}
    </section>
  );
}

function MineHead({ title, lock, due = false, x2 = false, times = 1, dot = false }: { title: string; lock: ReactNode; due?: boolean; x2?: boolean; times?: number; dot?: boolean }) {
  return (
    // (Short of room, the lock goes under the title: at 200% text the title stood a word a line beside it. Longer than the row, it goes on to a second line: at
    // 320 "change it until you start watching" ran off the phone.)
    <div className="flex flex-wrap items-baseline justify-between gap-x-2.5">
      <b className="type-head min-w-0">
        {/* A move due with no yellow button of its own (a pool's faces are the pick): the 8px dot is its present mark (games-shape §2). */}
        {dot && <i aria-hidden data-head-due className="mr-2 inline-block size-2 rounded-full bg-chyron-line align-[0.12em]" />}
        {title}
        {(x2 || times > 1) && (
          <>
            {" "}
            <X2 times={times > 1 ? times : 2} />
          </>
        )}
      </b>
      {lock && <span className={`max-w-full flex-none text-pretty text-detail font-bold ${due ? "text-foreground" : "text-muted-foreground"}`}>{lock}</span>}
    </div>
  );
}

/** Places on a team nobody's on yet. */
function EmptyPlaces({ n, how }: { n: number; /** You put somebody in it, or it's dealt. */ how: "pick" | "dealt" }) {
  const Mark = how === "pick" ? Plus : Shuffle;
  return (
    <span aria-hidden data-team-places={n} className="mt-2.5 grid w-full gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(6, Math.max(n, 4))}, minmax(0, 1fr))` }}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="grid aspect-[4/4.4] place-items-center rounded-[2px] bg-secondary text-muted-foreground">
          <Mark className="size-5" />
        </span>
      ))}
    </span>
  );
}

/** Your team still to pick, at your own pace: its places, empty, and who from, all of it a way in to the picking (pace-plate.tsx TeamSheet). The page's plate
 *  has the yellow; `button`: there's no plate, so it's here. */
function TeamToPick({ show, wg, button }: { show: ShowData; wg: GameView; button: boolean }) {
  const [open, setOpen] = useState(false);
  const { need } = wg.pace!.team!;
  const own = yourTeam(show.words);
  return (
    <Panel due data="team">
      <MineHead title={`Your ${own}`} lock={`0 of ${need}`} due />
      <button type="button" data-team-open aria-label={`Pick your ${own}: ${teamFrom(wg, show.words)}`} onClick={() => setOpen(true)} className="nd-press block w-full text-left">
        <EmptyPlaces n={need} how="pick" />
        <small className="mt-2.5 block text-detail text-muted-foreground">{teamFrom(wg, show.words)}</small>
      </button>
      {button && (
        <Btn tone="must" wide className="mt-3" onClick={() => setOpen(true)}>
          Pick your {own}
        </Btn>
      )}
      <TeamSheet seasonId={show.header?.seasonId ?? null} g={wg} open={open} onOpenChange={setOpen} words={show.words} />
    </Panel>
  );
}

/** Teams that come out of a hat, before they're drawn: your places, empty, and how they fill. */
function TeamToCome({ show, wg }: { show: ShowData; wg: GameView }) {
  return (
    <Panel data="team-to-come">
      <MineHead title={`Your ${yourTeam(show.words)}`} lock={null} />
      <EmptyPlaces n={wg.page.facts.each ?? 1} how="dealt" />
      <small className="mt-2.5 block text-detail text-muted-foreground">Dealt at random, to everyone at once. Nobody new can join after.</small>
    </Panel>
  );
}

/** When the move locks, as far as it's yours to know: at airtime ("Locks Wed 8:00 PM"); an episode that's aired and you haven't
 *  watched ("Until you start watching" in a live game you play at your own pace; "Locks when you reveal it" catching up); locked. */
function lockWords(p: LeagueProps): string {
  const { wg, show } = p;
  const n = glanceOf(wg).now;
  if (n.state === "locked" || wg.lineup?.locked || (n.editor === "pick" && wg.pick?.open === false)) return "Locked";
  // Started, at your own pace: that's what closes it (it went on saying "Until you start watching").
  if (wg.watching != null && wg.watching === n.ep) return "Locked";
  // Out of the playoffs, a lineup still theirs to look at counts for nothing (lane 7 part 12).
  if (wg.done) return "";
  if (wg.revealFirst) return `Reveal ${epName(show.words, wg.revealFirst, "short")} first`;
  const own = n.state === "due" ? "Until you start watching" : "Change it until you start watching";
  if (wg.late) return own;
  if (n.ep <= (show.latestAired ?? 0)) return own;
  // At your own pace a move locks when you start watching it, never at airtime (E3, BACKLOG 448: the page said airtime).
  if (wg.ownPace) return own;
  return n.locks ? `Locks ${when(n.locks)}` : "";
}

/** When the next lineups lock, as head to head's page has it between the two of you (the same rule as lockWords): short, over the one thing that matters. */
function duelLocks(p: LeagueProps): Locks {
  const { wg, show } = p;
  const n = glanceOf(wg, { next: show.upNext?.number ?? null, watcher: !!p.watcher }).now;
  const own = !!wg.ownPace || !!wg.late || n.ep <= (show.latestAired ?? 0);
  // Nobody sets a best few: when it's on.
  if (wg.h2h?.best) return !own && show.upNext?.airAt ? ["Airs", comingTime(Date.parse(show.upNext.airAt))] : null;
  if (wg.lineup?.locked || (wg.watching != null && wg.watching === n.ep)) return ["", "Locked"];
  if (wg.done) return null;
  if (wg.revealFirst) return ["First", `see ${epName(show.words, wg.revealFirst, "long")}`];
  if (own) return p.watcher ? null : ["Locks when", "you start watching"];
  const at = n.locks ? Date.parse(n.locks) : show.upNext?.airAt ? Date.parse(show.upNext.airAt) : null;
  return at ? ["Locks", lockTime(at)] : null;
}
/** What its faces and rows open: a castaway's card on that episode, that game, that person's season. */
const duelDoors = (drill: DrillState) => ({
  onCast: (id: string, n: number) => drill.open({ kind: "cast", id, episode: n }),
  onGame: (playerId: string, episode: number) => drill.open({ kind: "matchup", playerId, episode }),
  onPerson: (playerId: string) => drill.open({ kind: "person", playerId, episode: null }),
});
/** The episode Matchup was asked to open on: a row that names one (My team's last episode), else the address's (`?ep=`). */
function openedAt(): number | null {
  const at = resultsOpenAt;
  resultsOpenAt = null;
  if (at !== null) return at;
  return typeof window === "undefined" ? null : Number(new URL(window.location.href).searchParams.get("ep")) || null;
}

/** My team for a lineup game (ESPN's My Team): who's starting for the upcoming episode, the empty spot and why, the bench, who went home
 *  and is still on the team after them; each with their season, last episode and a spark of the last five. Swap, Start and Edit lineup open the lineup sheet
 *  (Your moves): there's no in-place swap. Your captain under it. */
function LineupEntry(p: LeagueProps) {
  const { show, wg, drill } = p;
  const L = wg.lineup!;
  const gl = glanceOf(wg, { next: show.upNext?.number ?? null });
  const n = gl.now;
  // Somebody of yours is out, and it's yours to pick who's in for them (replace/on-team.tsx TurnCard, over this).
  const turn = useOwnTurn(show, wg.leagueId).turn;
  const toFill = turn?.open ? turn.places.filter((x) => !x.now) : [];
  const cw = wg.castWeeks;
  const castOf = (id: string) => wg.cast.find((c) => c.id === id);
  const starters = L.starters.map(castOf).filter((c) => !!c);
  const roster = L.roster.map(castOf).filter((c) => !!c);
  const bench = roster.filter((c) => !L.starters.includes(c.id) && !c.left);
  // (Whoever's being replaced is the gap in your team, over this.)
  const gone = roster.filter((c) => c.left && !toFill.some((x) => x.out.id === c.id));
  // The episode's started with nobody in it: closed, and said as that (due-words.js), never places to fill.
  const started = wg.watching != null && wg.watching === L.episode;
  const missed = started && !starters.length && !wg.done ? missedMove({ kind: "lineup", ep: epTitle(show.words, L.episode, "short"), by: "watching", last: !!show.header?.episodeCount && L.episode >= show.header.episodeCount }) : null;
  const open = missed ? 0 : Math.max(0, L.slots - starters.length);
  // Spots the bench can fill, and the rest nobody can (round e3r §3: one line, never three identical empty rows).
  const fillable = Math.min(open, bench.length);
  // Somebody to replace while the lineup has nothing to fill: that button holds the yellow (one yellow a screen).
  const owesNow = toFill.length > 0;
  const empty = open - fillable;
  // Nothing has scored yet: no points line, and a line on what starting means (E3: "0 pts · 0 Ep 0", nothing said only starters score).
  const scored = wg.through >= Math.max(1, wg.from ?? 1);
  const editable = !L.locked && !started && !wg.revealFirst;
  const edit = () => openMove("lineup", wg.leagueId);
  // Swap and Start in place (piece 6, games-intent.md §4 "Its controls"): the first tap lifts a row, the second on the other side saves,
  // and the toast's Undo puts the lineup back. Blind backups or group slots keep the sheet (its button below). (A captain benched is the next pick who starts, and is captain again back in: the server's rule.)
  const inPlace = editable && !L.blind && !wg.twists?.slots?.length && !wg.twists?.offered;
  const [lift, setLift] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // What a lift means, for a screen reader (the row's button says the trade; this polite line says what's next).
  const [said, setSaid] = useState("");
  const after = useAfterSave();
  const nameOf = (id: string) => firstName(castOf(id)?.name);
  // A save: its toast's button says where Undo goes back to ("Back to Cristian"), none when nothing changed but the lineup being set;
  // focus lands on the moved row's button once it's redrawn (piece 6's critique: a swap dropped focus).
  const setStarters = async (ids: string[], words: string, back: string | null, focusId: string | null = null) => {
    const was = L.starters;
    const same = was.length === ids.length && was.every((id) => ids.includes(id));
    setBusy(true);
    try {
      await write.lineup(wg.leagueId, L.epId, wg.playerId, ids);
      await after();
      toast(words, same ? {} : { label: back ?? "Put it back", undo: () => void write.lineup(wg.leagueId, L.epId, wg.playerId, was).then(after, (e) => toast.quiet(`Not undone: ${(e as Error).message}`)) });
      setSaid("");
      if (focusId) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-lineup-row="${focusId}"] [data-lineup-act]`)?.focus());
    } catch (e) {
      toast.quiet(`Not saved: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };
  const act = (id: string) => {
    if (!inPlace) return edit();
    if (lift === id) {
      setSaid(`${nameOf(id)} put back`);
      return setLift(null);
    }
    const starting = L.starters.includes(id);
    if (!lift) {
      // An open spot takes a bench row at once.
      if (!starting && L.starters.length < L.slots) return void setStarters([...L.starters, id], `${nameOf(id)} starts`, `Bench ${nameOf(id)}`, id);
      setSaid(starting ? `${nameOf(id)} picked to sit · choose who starts instead` : `${nameOf(id)} picked to start · choose who sits`);
      return setLift(id);
    }
    const [inId, outId] = L.starters.includes(lift) ? [id, lift] : [lift, id];
    setLift(null);
    void setStarters(L.starters.map((s) => (s === outId ? inId : s)), `${nameOf(inId)} starts, ${nameOf(outId)}'s on the bench`, `Back to ${nameOf(outId)}`, inId);
  };
  // What a row's button does, whole, for a screen reader ("Start Ori, bench Cristian"): the word on it alone repeats down the list.
  const said1 = (id: string, btn: string): string => {
    const n = nameOf(id);
    if (btn === "Cancel") return `Cancel the swap: ${n} stays ${L.starters.includes(id) ? "in" : "on the bench"}`;
    if (!lift) return btn === "Swap" ? `Swap ${n} out` : L.starters.length < L.slots ? `Start ${n}` : `Start ${n}: then choose who sits`;
    const other = nameOf(lift);
    return btn === "Start" ? `Start ${n}, bench ${other}` : `Bench ${n}, start ${other}`;
  };
  // A row's word: Swap on a starter and Start on the bench; one lifted, it reads Cancel and the other side what the tap does.
  const word = (id: string, side: "start" | "bench"): string | null => {
    if (!lift || !inPlace) return side === "start" ? (bench.length ? "Swap" : null) : "Start";
    if (lift === id) return "Cancel";
    return L.starters.includes(lift) ? (side === "bench" ? "Start" : null) : side === "start" ? "Bench" : null;
  };
  // Best lately, while it beats the lineup as set: the sheet's preset as one tap, saying the swap ("Start Ori, bench Cristian").
  const best = scored && inPlace ? bestLately(wg) : [];
  const ins = best.filter((id) => !L.starters.includes(id));
  const outs = L.starters.filter((id) => !best.includes(id));
  const sum = (ids: string[]) => ids.reduce((s, id) => s + latelyOf(wg, id), 0);
  const suggest = ins.length > 0 && ins.length === outs.length && sum(ins) > sum(outs) ? `Start ${ins.map(nameOf).join(" and ")}, bench ${outs.map(nameOf).join(" and ")}` : null;
  const and = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : (xs[0] ?? ""));
  // Waivers just ran: who came in for you is tagged New on the bench (slice 4).
  const isNew = new Set(p.waivers?.stage === "processed" ? (p.waivers.run?.moves ?? []).filter((m) => m.you && m.add).map((m) => m.add!.id) : turn ? placesIn(turn).map((x) => x.now!.id) : []);
  const row = (c: NonNullable<ReturnType<typeof castOf>>, btn: string | null) => {
    return (
      <div key={c.id} data-lineup-row={c.id} data-lifted={lift === c.id || undefined} className={`grid grid-cols-[44px_minmax(0,1fr)_auto_auto] items-center gap-x-2.5 border-t border-border py-2 ${c.left ? "text-muted-foreground [&>*:first-child]:opacity-45" : ""} ${lift === c.id ? "chosen -mx-2 px-2" : ""}`}>
        <button type="button" aria-label={c.name} onClick={() => drill.open({ kind: "cast", id: c.id })} className="nd-press">
          <span className="relative block">
            <Face src={c.photo} name={c.name} className={`size-11 rounded-[2px] text-body ${c.left ? "grayscale" : ""}`} />
            {c.tribe?.colour && !c.left && <i aria-hidden data-tribe-edge className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: c.tribe.colour }} />}
            {wg.twists?.captain?.castawayId === c.id && !c.left && !wg.done && <CaptainTag times={wg.twists.captain.times} />}
          </span>
        </button>
        <span className="min-w-0">
          <button type="button" data-cast-name onClick={() => drill.open({ kind: "cast", id: c.id })} className="block max-w-full text-left text-body font-semibold leading-tight">
            {c.name}
            {isNew.has(c.id) && <span data-new className="ml-2 rounded-[3px] bg-good/20 px-1.5 py-0.5 align-[2px] text-badge font-extrabold uppercase tracking-[0.06em] text-good">New</span>}
          </button>
            {/* The season's points only: the last episode is the spark's last bar and Your season's (PFD 3: My team over its 80 words). */}
          {/* Two lines at most, never an ellipsis over the episode's split (the captain's "Captain · 7.5 points · +2 Ep 5" at 390). */}
          <small className="line-clamp-2 block text-detail text-muted-foreground">
            {wg.twists?.captain?.castawayId === c.id && !c.left && !wg.done && <span className="font-semibold text-foreground">Captain · </span>}
            {c.left ? `Went home ${epName(show.words, c.out ?? wg.through, "short")}` : wg.market?.price[c.id] ? marketWords(wg.market.price[c.id], epName(show.words, wg.market.through, "short")) : !scored ? `Plays ${epName(show.words, L.episode, "short")}` : <SplitLine total={c.points ?? 0} weeks={scoringWeeks(cw, c.id)} words={show.words} />}
            {!c.left && hasTooWords(wg, c.id) ? ` · ${hasTooWords(wg, c.id)}` : ""}
          </small>
        </span>
        {c.left || wg.market ? <span /> : <ScoreSpark weeks={(scoringWeeks(cw, c.id) ?? []).slice(-5)} label={sparkLabel(scoringWeeks(cw, c.id) ?? [], show.words)} />}
        {btn && editable ? (
          <button type="button" data-lineup-act={btn} disabled={busy} aria-label={inPlace ? said1(c.id, btn) : undefined} aria-pressed={inPlace ? lift === c.id : undefined} onClick={() => act(c.id)} className="nd-press grid h-11 w-[76px] place-items-center rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-foreground">
            <span className={`grid h-8 w-full place-items-center rounded-[2px] text-body-small font-bold ${lift && btn !== "Cancel" ? "outline-[1.5px] -outline-offset-[1.5px] outline-foreground" : "outline-1 -outline-offset-1 outline-edge"}`}>{btn}</span>
          </button>
        ) : (
          <span />
        )}
      </div>
    );
  };
  const cap = wg.twists?.captain ?? null;
  const paper = editable && !wg.done ? onPaperNow(wg, L.starters, cap?.castawayId ?? null, cap?.times ?? 1) : null;
  const times = episodeTimes(show, wg);
  // (Only while the show has a group to pick: after the merge it has none, and the slot says so.)
  const slotOpen = editable && wg.twists?.offered?.groups.length ? (wg.twists?.slots ?? []).filter((x) => x.status === "empty" || x.status === "dropped").length : 0;
  const tw = p.twist?.next && p.twist.next.episode === L.episode ? p.twist : null;
  // Who chooses: last episode's top scorer (the twist's rule; the read names them).
  const chooser = tw?.next?.by?.name || gl.last.best?.name || "The top scorer";
  // Chosen, before the episode: sealed for everyone, the chooser's own with Change (slice 6).
  const twLater = !!tw && (tw.next!.youChoose ? !!tw.next!.choice : !!tw.next!.chosen);
  return (
    <Panel due={n.state === "due"} data="lineup">
      {/* Set says it's done in the ink ("All set", PFD 7 and the cold read: "Set" read as a button); the lock stays muted. */}
      <MineHead
        title={wg.done ? "Your team" : missed ? missed.title : `${epTitle(show.words, L.episode, "short")} · your lineup${n.opponent ? ` · vs ${n.opponent}` : ""}`}
        lock={
          missed ? null :
          // A group slot still to fill is a move (BACKLOG 578.4: "All set" over "No group yet"): "1 to do" until it's picked.
          slotOpen ? (
            <>
              <span data-lineup-set="todo" className="text-foreground">{slotOpen} to do</span> · {lockWords(p).replace(/^./, (c) => c.toLowerCase())}
            </>
          ) : L.set && editable && n.state !== "due" && !empty ? (
            <>
              {/* A lineup nobody touched says whose it is here, once: over the starters it broke their heading onto two lines at 390. */}
              <span data-lineup-set className="text-foreground">{L.carried ? "Same as last time" : "All set"}</span> · {lockWords(p).replace(/^./, (c) => c.toLowerCase())}
            </>
          ) : (
            lockWords(p)
          )
        }
        due={n.state === "due"}
        times={times}
      />
      {/* Who's ahead on paper (matchup/page.tsx), from who's starting this moment: it moves as somebody's swapped in. */}
      {paper && <p data-lineup-paper className="type-row mt-1.5">{paper}</p>}
      {missed && <p data-lineup-missed className="mt-1 text-pretty text-detail text-muted-foreground">{missed.line.replace(/(\S) (\d)/g, "$1\u00a0$2")}</p>}
      {/* Behind, in a game played together: the lineup still open ahead of this locked week (E3, BACKLOG 448). */}
      {wg.ahead && show.header?.seasonId && <AheadRow show={show} seasonId={show.header.seasonId} game={wg} />}
      {/* A secret role (slice 6): one quiet line, for its holder and for everyone else (never who). */}
      <RoleLine roles={p.roles} players={gl.field.length} />
      {/* The top scorer's twist (slice 5): what it could make the episode, said once on the head; the chooser has it as a move first. */}
      {twLater && <TwistLater leagueId={wg.leagueId} t={tw!} words={show.words} times={times} />}
      {tw && !twLater && !tw.next!.youChoose && (
        <p data-twist-line className="mt-1.5 text-detail leading-snug text-muted-foreground">
          <b className="text-row text-foreground">
            {tw.next!.choice ? `${tw.twist.of.find((o) => o.id === tw.next!.choice)?.name ?? "A twist"} for ${epName(show.words, tw.next!.episode, "short")}` : times > 1 ? `${epTitle(show.words, tw.next!.episode, "short")} counts ×${num(times)} · ${chooser}'s twist makes it ${tw.twist.of.map((o) => `×${num(o.times * times)}`).join(" or ")}` : `${chooser}'s twist could make ${epName(show.words, tw.next!.episode, "short")} ${tw.twist.of.map((o) => `×${num(o.times)}`).join(" or ")}`}
          </b>
          <br />
          {twistWhy(tw.twist, tw.next!.episode - 1, chooser, tw.next!.tied)}{tw.next!.tied ? "," : ""} and chooses for everyone{tw.next!.closesAt ? ` · no choice by ${lockTime(Date.parse(tw.next!.closesAt))}, no twist` : ""}
        </p>
      )}
      {!missed && <p className="mb-1.5 mt-1.5 flex items-baseline gap-2 type-label text-muted-foreground">
        <span className="min-w-0 flex-1">
          {/* Nobody starts for someone who can't score any more, so nothing reads as one short (lane 7 part 12). */}
          {wg.done ? "Still on the show" : `Starting${starters.length < L.slots ? ` · ${starters.length} of ${L.slots}` : ""}`}
        </span>
        {/* The sparks' column named once (lane 3 part 5: the cold read couldn't say what the little bars were). */}
        {scored && !wg.market && starters.some((c) => !c.left) && (
          <span data-spark-head className="flex-none normal-case tracking-normal text-[12px] font-semibold">
            {((n) => (n === 1 ? `Last ${show.words.episode.toLowerCase()}` : `Last ${n} ${show.words.episode.toLowerCase()}s`))(Math.min(5, (scoringWeeks(cw, starters[0].id) ?? []).length) || 5)}
          </span>
        )}
      </p>}
      {/* (No sentence on who scores: the header's line says "Start 3 each episode", piece 6's critique. Fewer than that, with few left: said.) */}
      {!missed && !wg.done && !L.locked && fewerWords(L, L.carried, show.words.people.toLowerCase()) && <p data-lineup-fewer className="mb-1.5 text-pretty text-body-small text-foreground">{fewerWords(L, L.carried, show.words.people.toLowerCase())}</p>}
      {inPlace && (
        <p aria-live="polite" data-lineup-said className="sr-only">
          {said}
        </p>
      )}
      {starters.map((c) => row(c, word(c.id, "start")))}
      {Array.from({ length: fillable }, (_, i) => (
        <div key={`open-${i}`} data-lineup-open className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-2.5 border-t border-border py-2">
          <span aria-hidden className="grid size-11 place-items-center rounded-[2px] bg-secondary text-[24px] text-muted-foreground">
            +
          </span>
          <span className="min-w-0">
            <b className="block text-row">Open spot</b>
            <small className="text-detail text-muted-foreground">{bench[i] ? "From your bench" : "Start someone from your bench"}</small>
          </span>
          {editable ? (
            <button type="button" data-lineup-act="Start" onClick={edit} className="nd-press grid h-11 place-items-center">
              <span className="grid h-8 place-items-center rounded-[2px] bg-secondary px-3 text-body-small font-bold">{bench[i] ? `Start ${firstName(bench[i].name)}` : "Start"}</span>
            </button>
          ) : (
            <span />
          )}
        </div>
      ))}
      {/* Nobody left to start is a door to Waivers, not for someone who can't score any more (lane 7 part 12). */}
      {empty > 0 &&
        !wg.done &&
        (() => {
          // Round e3m: the empty row is a door to Waivers with the week's time (it was a grey line nobody could tap).
          if (toFill.length) return null;
          const wv = !wg.asYouGo && wg.page.places.includes("move:waivers");
          const closes = p.waivers?.closes ?? null;
          const behind = p.waivers?.revealFirst ?? null;
          const line = !wv ? "Nobody's left on your team to start" : closes ? `Fill it in Waivers${behind ? ` after ${epName(show.words, behind, "short")}` : ""} · by ${lockTime(Date.parse(closes))}` : "Fill it in Waivers";
          const kids = (
            <>
              <span aria-hidden className="grid size-11 place-items-center rounded-[2px] bg-secondary text-row font-extrabold text-muted-foreground">
                {empty}
              </span>
              <span className="min-w-0">
                <b className="block text-row">No one left to start {empty === 1 ? "a spot" : `${empty} spots`}</b>
                <small className="text-detail text-muted-foreground">{line}</small>
              </span>
              {wv ? <ChevronRight className="size-4 text-muted-foreground" aria-hidden /> : <span />}
            </>
          );
          const cls = "grid w-full grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-2.5 border-t border-border py-2 text-left";
          return wv && show.header?.seasonId ? (
            <NavLink href={`${paths.showPage(show.header.seasonId, "waivers")}?game=${wg.leagueId}`} data-lineup-empty={empty} className={`nd-press ${cls}`}>
              {kids}
            </NavLink>
          ) : (
            <div data-lineup-empty={empty} className={cls}>
              {kids}
            </div>
          );
        })()}
      {/* Your captain, straight under the people who are playing (only one of them can be it), and what else multiplies what they score this episode (slice 5); Change, one tap (BACKLOG 1186). */}
      {!wg.done && !missed && <CaptainDoor g={wg} words={show.words} note={cap && times > 1 ? `×${num(cap.times * times)} with ${epName(show.words, L.episode, "short")}'s ×${num(times)}` : null} />}
      {bench.length > 0 && (
        <>
          <p className="mb-1.5 mt-4 type-label text-muted-foreground">{missed ? `Your ${yourTeam(show.words)}` : "Bench"}</p>
          {bench.map((c) => row(c, word(c.id, "bench")))}
        </>
      )}
      {/* Your group slots (slice 6): a row each under the lineup, filled or waiting on the slot block above. */}
      <SlotRows wg={wg} group={show.header?.show.terms.tribe ?? null} />
      {gone.length > 0 && <GoneList>{gone.map((c) => row(c, null))}</GoneList>}
      {/* Due with a full lineup shown, the one yellow says who starts and saves it; set, Best lately's swap while it's better; the
          sheet stays for what the card can't do in place (blind backups, group slots) and a lineup that isn't full. */}
      {editable && inPlace && n.state === "due" && starters.length === L.slots ? (
        // One yellow a screen (piece 6's critique, P1): somebody to replace holds it, so this one is grey then.
        <button type="button" data-edit-lineup="save" disabled={busy} onClick={() => void setStarters(L.starters, `${and(L.starters.map(nameOf))} start`, null)} className={`nd-press mt-3.5 flex min-h-[52px] w-full items-center justify-center rounded-[3px] px-4 text-center text-row font-bold leading-tight ${owesNow ? "bg-secondary text-foreground" : "bg-chyron text-chyron-foreground"}`}>
          Start {and(L.starters.map(nameOf))}
        </button>
      ) : editable && inPlace && n.state !== "due" ? (
        suggest && (
          // The swap says its outcome; its reason ("more points lately") went for My team's word budget (PFD 3).
          <button type="button" data-lineup-suggest disabled={busy} onClick={() => void setStarters(best, `${ins.map(nameOf).join(" and ")} ${ins.length > 1 ? "start" : "starts"}, ${outs.map(nameOf).join(" and ")} on the bench`, `Back to ${outs.map(nameOf).join(" and ")}`, ins[0] ?? null)} className="nd-press mt-3 inline-flex min-h-11 max-w-full items-center gap-2.5 rounded-[3px] px-3.5 text-left outline-1 -outline-offset-1 outline-edge">
            <b className="text-[14.5px]">{suggest}</b>
          </button>
        )
      ) : (
        editable && (
          <button type="button" data-edit-lineup onClick={edit} className={`nd-press mt-3.5 flex h-[50px] w-full items-center justify-center rounded-[3px] text-row font-bold ${n.state === "due" && (fillable > 0 || !owesNow) ? "bg-chyron text-chyron-foreground" : "bg-secondary text-foreground"}`}>
            {n.state === "due" ? "Set your lineup" : "Edit lineup"}
          </button>
        )
      )}
    </Panel>
  );
}

/** Who went home and is still on the team, always shown (dimmed rows, the Bench label's style): who someone drafted or started,
 *  the misses too, is how you read their strategy (the user, 2026-12-02). Gone from the list only once they've left the team (a
 *  waiver swap or replacement), which takes them off the roster. */
function GoneList({ children }: { children: ReactNode }) {
  return (
    <div data-gone-list>
      <p className="mb-1.5 mt-4 type-label text-muted-foreground">Went home</p>
      {children}
    </div>
  );
}

/** My team for a game with nothing to set each episode (a draft that counts everyone, Outlast): your team, still in or out. */
function TeamEntry({ show, wg, drill }: LeagueProps) {
  const cw = wg.castWeeks;
  // An Outlast: the race in its rate (a point a boot for each still in), beside whoever you're chasing (docs/design-round/outlast-page.md).
  const outlast = outlastOf(wg);
  const gl = glanceOf(wg, { next: show.upNext?.number ?? null });
  const rival = outlast ? (gl.you && gl.you.place > 1 ? gl.byPlace.filter((x) => x.value > gl.you!.value).sort((a, b) => a.value - b.value)[0] : gl.byPlace.find((x) => !x.you)) : null;
  const rivalIn = rival ? (wg.table.find((r) => r.playerId === rival.playerId)?.team ?? []).filter((id) => !wg.cast.find((c) => c.id === id)?.left).length : 0;
  const team = (wg.you?.team ?? []).map((id) => wg.cast.find((c) => c.id === id)).filter((c) => !!c);
  // The show's winner leads the team, never in Went home (BACKLOG 464's family on the page).
  const champ = team.filter((c) => c.won);
  // Nor whoever was there when a season nobody wins ended.
  const stayed = (c: (typeof team)[number]) => !c.left || c.finish === "end";
  const inn = [...champ, ...team.filter(stayed)];
  // (Whoever's being replaced is the gap in your team, over this: replace/on-team.tsx.)
  const turn = useOwnTurn(show, wg.leagueId).turn;
  const gone = team.filter((c) => !stayed(c) && !c.won && !(turn?.open && turn.places.some((x) => !x.now && x.out.id === c.id)));
  const series = (id: string) => (cw ? cw.episodes.map((_, i) => cw.points[id]?.[i] ?? null) : []);
  // Best ball (the catalog's `best-ball`, l3-shape.md A13): the last episode's best n in words, and each castaway's counted rate.
  const bestN = wg.page.facts.best ?? null;
  const weeks = bestN ? (wg.you?.weeks ?? []) : [];
  const bw = bestN ? bestWords(bestN, weeks[weeks.length - 1], (id) => wg.cast.find((c) => c.id === id)?.name ?? "", bestN === wg.page.facts.each) : null;
  const countedIn = (id: string) => weeks.filter((w) => w.started.some((x) => x.id === id && x.points !== 0)).length;
  // Of the episodes they were yours (a replacement's from the week they came in).
  const heldFor = (id: string) => weeks.filter((w) => w.started.some((x) => x.id === id) || w.bench.some((x) => x.id === id)).length;
  // The finale call, while it isn't yours to make yet (it opens once you've seen the episode before the finale): not open, not made.
  const finaleQ = wg.page.questions.find((q) => q.lock === "finale" && q.section === "once");
  const callBefore = finaleQ && !wg.over && !wg.cast.some((c) => c.won) && !(wg.sheet && wg.sheet.of > 0) && wg.through < episodesOf(show) - 1 ? { ask: finaleQ.ask, points: finaleQ.points ?? 0 } : null;
  const capt = !wg.over ? (wg.twists?.captain ?? null) : null;
  const isCap = (id: string) => capt?.castawayId === id;
  const row = (c: (typeof team)[number]) => (
    <div key={c.id} className={`grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-2.5 border-t border-border py-2 ${!stayed(c) && !c.won ? "text-muted-foreground [&>*:first-child]:opacity-45" : ""}`}>
      <button type="button" aria-label={c.name} onClick={() => drill.open({ kind: "cast", id: c.id })}>
        <span className="relative block size-11 overflow-hidden rounded-[8px]">
          <Face src={c.photo} name={c.name} className={`size-11 text-body ${!stayed(c) && !c.won ? "grayscale" : ""}`} />
          {isCap(c.id) && <CaptainTag times={capt!.times} />}
        </span>
      </button>
      <span className="min-w-0">
        <button type="button" data-cast-name onClick={() => drill.open({ kind: "cast", id: c.id })} className="block max-w-full text-left text-body font-semibold leading-tight">
          {c.name}
        </button>
        <small className="text-detail text-muted-foreground">
          {isCap(c.id) && <span className="font-semibold text-foreground">Captain · </span>}
          {/* "points", never "pts" (the plan's batch, rule 7; lane 3 on Your team). */}
          {wg.season?.places?.[c.id] && (
            <>
              <GroupTag word={wg.season.places[c.id].word} colour={wg.season.places[c.id].colour} />
              {" · "}
            </>
          )}
          {c.won ? `Won it all${outlast ? ` · ${plural(c.points ?? 0, "point")}` : ""}` : c.finish === "end" ? "Finished the season" : c.left ? `Went home ${epName(show.words, c.out ?? wg.through, "short")}${outlast && c.place ? ` · ${ord(c.place)} · ${plural(c.points ?? 0, "point")}` : ""}` : outlast ? `${plural(c.points ?? 0, "point")} · still in` : bw && weeks.length ? `${plural(c.points ?? 0, "point")} · counted ${countedIn(c.id)} of ${heldFor(c.id)}` : `${plural(c.points ?? 0, "point")} this season`}
          {!c.left && hasTooWords(wg, c.id) ? ` · ${hasTooWords(wg, c.id)}` : ""}
        </small>
      </span>
      {/* (An Outlast's weeks are a point a boot while they're in: a flat line, so no sparkline.) */}
      {c.left || outlast ? <span /> : <Spark points={series(c.id).slice(-5)} />}
    </div>
  );
  // Before the draft (a draw waiting to be dealt): no team yet, and "None of yours still in" read as one that had all gone home (part 20).
  if (!team.length && wg.through < (wg.from ?? 1)) return null;
  return (
    <Panel data="team">
      <MineHead title="Your team" lock={champ.length ? `${firstName(champ[0].name)} won it all` : `${inn.length} of ${team.length} still in`} />
      {outlast ? (
        <p data-outlast-rate className="mb-1 mt-1 text-detail leading-snug text-muted-foreground">
          <b className="text-row text-foreground">{champ.length ? `${firstName(champ[0].name)} won it all` : inn.length ? `${inn.length} still in · ${wg.page.facts.reverse ? `${inn.length} fewer each time someone goes home` : `+${inn.length} each time someone goes home`}` : "None of yours still in"}</b>
          {rival ? ` · ${rival.first}: ${rivalIn} still in` : ""}
        </p>
      ) : (
        bw ? (
          <p data-best-ball className="mb-1 mt-1 text-detail leading-snug text-muted-foreground">
            <b className="text-row text-foreground">{bw.line}</b>
            {weeks.length ? (bw.sub ? ` · ${bw.sub}` : "") : " · nothing to set"}
          </p>
        ) : (
          <p className="mb-1 mt-1 text-detail text-muted-foreground">Nothing to set each episode.</p>
        )
      )}
      {/* The sparks' column named once, as the lineup's is (lane 3 part 5). */}
      {!outlast && inn.some((c) => series(c.id).length > 0) && (
        <p data-spark-head className="mb-1.5 mt-1 text-right text-[12px] font-semibold text-muted-foreground">
          {((n) => (n === 1 ? `Last ${show.words.episode.toLowerCase()}` : `Last ${n} ${show.words.episode.toLowerCase()}s`))(Math.min(5, series(inn[0]?.id ?? "").length) || 5)}
        </p>
      )}
      {inn.map(row)}
      {!wg.over && <CaptainDoor g={wg} words={show.words} />}
      {gone.length > 0 && <GoneList>{gone.map(row)}</GoneList>}
      {/* The finale call before it opens (round e3o: a seat that couldn't make it yet was never told it existed): one quiet line. */}
      {outlast && callBefore && (
        <p data-call-later className="mt-3 text-detail leading-snug text-muted-foreground">
          <b className="font-semibold text-foreground">The finale call</b> · {callBefore.ask} · +{num(callBefore.points)} · opens once you&apos;ve seen{" "}
          {epTitle(show.words, episodesOf(show) - 1, "short")}
          {wg.ownPace ? "" : ", before the finale airs"}
        </p>
      )}
      {/* The finale seen, the season not decided yet (others still to play): how your call went, here, not only on Final (round e3o). */}
      {outlast && !wg.over && wg.cast.some((c) => c.won) && <YourSeasonPicks show={show} wg={wg} />}
    </Panel>
  );
}

/** Whose was left that episode, and had a guess put in (extras.forgot): said once under everybody's, never as anything they said. */
function GuessedFor({ people }: { people: { you: boolean; name: string }[] }) {
  if (!people.length) return null;
  const who = [...people].sort((a, b) => Number(b.you) - Number(a.you)).map((p) => (p.you ? "you" : firstName(p.name)));
  return <p data-guessed-for className="pb-1 pt-2 text-detail text-muted-foreground">We guessed for {someNamed(who, undefined)}</p>;
}

/** My pick (a pool, picks, objectives): the pick right here, Pick · Stats, today's Your moves whole (the episode night's gate, a second
 *  pick, lives and mulligans, the finale's Who wins?, Reveal Ep N first), saved by "Pick Linnea" (never "Lock in": that's the strip's
 *  word for closing all your moves). */
function PickEntry(p: LeagueProps) {
  const { show, wg } = p;
  const gl = glanceOf(wg, { next: show.upNext?.number ?? null });
  const n = gl.now;
  const P = wg.pick!;
  // The cycle said once under the head (A5, A23): never twice, or everyone back once you've used them all; before the first, that they're spent.
  const usedLine = P.finale ? null : !P.blocked.length ? (wg.page.facts.fresh && gl.main !== "ladder" ? "Once you've picked somebody, you can't pick them again." : null) : P.blocked.some((b) => b.reason === "used") ? "Used ones can't be picked again" : P.blocked.some((b) => b.reason === "cycle") ? `${P.available.length} you haven't used · then everyone's back` : wg.page.facts.fresh && gl.main !== "ladder" ? "Everyone's back, except who you had last episode." : null;
  // A game played on a card (objectives, weeks won): the card says what scores (docs/design-round/objectives-page.md).
  const card = wg.card?.next && wg.card.next.episode === P.episode ? wg.card.next : null;
  const rule = gl.main === "ladder" ? `Pick someone who ${wg.page.facts.waysOut ? `won't be ${wg.page.facts.waysOut}` : "stays"}. You can't repeat until you've used everyone: ${P.available.length} left this time round.` : card ? `${gl.design.value === "weeks" ? "Most goals wins the episode" : "Each goal counts once"} · pick ${P.each === 1 ? "who'll hit them" : `the ${P.each} who'll hit them`}` : P.each > 1 && !P.picks.length && n.state === "due" && !P.finale ? `They score what they do in ${epName(show.words, P.episode, "short")}.` : `Pick ${P.each === 1 ? "one" : P.each}. They score what they do in ${epName(show.words, P.episode, "short")}.`;
  const you = gl.you;
  // A pool says the move as its head until it's made ("Pick who stays in Ep 6"); its faces are the rest (piece 6, games-intent.md §5).
  const pool = gl.main === "ladder";
  const made = P.picks.length > 0 || !!P.pick;
  const ep = epName(show.words, P.episode, "short");
  // Once made, the head names it (PFD: with everyone still in, the face can sit below the phone's first view).
  const mine = (P.picks.length ? P.picks : P.pick ? [P.pick] : []).map((id) => firstName(wg.cast.find((c) => c.id === id)?.name)).filter(Boolean);
  const ask = !made && !P.finale && (pool || (n.state === "due" && P.each > 1));
  const head = ask
    ? pool
      ? `${P.second ? "Pick 2 who stay" : wg.page.facts.waysOut ? `Pick who won't be ${wg.page.facts.waysOut}` : "Pick who stays"} in ${ep}`
      : `Pick ${P.each} for ${ep}`
    : P.guessed && mine.length
      ? `${ep} · our guess · ${mine.join(" and ")}`
    : pool && mine.length === 1
      ? `${ep} · your pick · ${mine[0]}`
      : `${ep} · your pick${P.each > 1 ? "s" : ""}`;
  // Closed with nothing in: what happened and what's next, in the strip's words, and nothing else (it said "Change it until you start
  // watching" over "Picks are closed for Episode 6": BACKLOG 868).
  if (!P.open && !made && !wg.revealFirst) {
    const end = show.header?.episodeCount;
    const said = missedMove({ kind: "pick", ep, by: wg.watching === P.episode ? "watching" : "air", last: !!wg.ahead || (!!end && P.episode >= end), guessed: !!P.guesses });
    return (
      <Panel data="pick">
        <MineHead title={said.title} lock={null} />
        {/* (What it cost, in a pool: a night without a pick is one, whatever its lives and streaks make of it.) */}
        <p data-pick-missed className="type-small mt-1 text-pretty text-muted-foreground">{(pool && !P.guesses ? said.line.replace(/^([^·]+?)(?= ·|$)/, "$1, so it counts as a miss") : said.line).replace(/(\S) (\d)/g, "$1 $2")}</p>
        {wg.ahead && show.header?.seasonId && <AheadRow show={show} seasonId={show.header.seasonId} game={wg} />}
      </Panel>
    );
  }
  return (
    <Panel due={n.state === "due"} data="pick">
      <MineHead
        title={head}
        lock={
          // In, and yours to change: "All set", as the lineup's head says it.
          P.open && n.state === "set" && (!P.second || P.second.id) ? (
            <>
              <span data-pick-set className="text-foreground">All set</span> · {lockWords(p).replace(/^./, (c) => c.toLowerCase())}
            </>
          ) : (
            lockWords(p)
          )
        }
        due={n.state === "due"}
        dot={ask && n.state === "due"}
      />
      {/* A seat behind, playing together: the pick open ahead of its locked week, picked without spoilers (E3's pool, 2026-12-09). */}
      {wg.ahead && show.header?.seasonId && <AheadRow show={show} seasonId={show.header.seasonId} game={wg} />}
      {!P.finale && !pool && <p className="mt-1 text-detail text-muted-foreground">{rule}</p>}
      {usedLine && <p data-used-line className="type-small mt-1 text-muted-foreground">{usedLine}</p>}
      {P.guessed ? <p data-guessed className="type-small mt-1 text-muted-foreground">You hadn’t picked, so we guessed for you.</p> : P.guesses && P.open && !made && <p data-forget className="type-small mt-1 text-muted-foreground">{FORGET}</p>}
      {card && <CardStrip show={show} wg={wg} day={card} />}
      <div className="mt-2.5 empty:hidden">
        <MovesInPlace show={show} seasonId={show.header?.seasonId ?? ""} game={wg} />
      </div>
      {/* A pool's used ones are marked on its faces, and its picks so far are Your season's (piece 6): neither said twice. */}
      {!pool && gl.design.value === "streak" && you && you.picks.length > 0 && (
        <>
          <p className="mb-1.5 mt-4 type-label text-muted-foreground">Your picks so far</p>
          <div className="grid grid-cols-8 gap-1">
            {you.picks.filter((k) => k.correct !== null).slice(-8).map((k) => {
              const c = wg.cast.find((x) => x.id === k.castawayId);
              return (
                <span key={k.episode} className="relative grid justify-items-center">
                  <Face src={c?.photo ?? null} name={c?.name} className="size-[26px] rounded-[6px] text-badge" />
                  <i className={`absolute -bottom-1 -right-0.5 grid size-3.5 place-items-center rounded-full text-[9px] font-black not-italic ${k.correct ? "bg-good text-good-foreground" : "bg-live text-white"}`}>{k.correct ? "✓" : "✕"}</i>
                </span>
              );
            })}
          </div>
        </>
      )}
    </Panel>
  );
}

/** The last episode as one line at My tab's foot, opening everyone's results; highlighted the first time it's seen (the news). */
/** Out of a pool (round e3p): when you went out and how far you lasted, then the race still on: who's still standing, their hearts. */
function PoolOutCard({ show, wg, gl, drill }: LeagueProps & { gl: GlanceM }) {
  const pool = poolOf(wg, show)!;
  const me = gl.you ? pool.by.get(gl.you.playerId) : null;
  if (!me) return null;
  const standing = pool.seats.filter((x) => x.out == null);
  return (
    <Panel data="out">
      <b data-pool-out={me.out ?? ""} className="block text-[22px] leading-tight">{me.out != null ? `Out in ${epName(show.words, me.out, "short")}` : "Out"}</b>
      <small className="mt-0.5 block text-detail text-muted-foreground">
        {[`lasted ${me.lasted} of ${pool.of}`, me.best ? `best streak ${me.best}` : null, me.boughtBack != null ? `bought back ${epName(show.words, me.boughtBack, "short")}` : null].filter(Boolean).join(" · ")}
      </small>
      {standing.length > 0 && (
        <>
          <p className="mb-1 mt-3.5 type-label text-muted-foreground">Still standing</p>
          {standing.map((x) => (
            <button key={x.playerId} type="button" data-still-standing={x.name} onClick={() => drill.open({ kind: "you-them", playerId: x.playerId })} className="nd-press grid w-full grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-x-2.5 border-t border-border py-2 text-left">
              <PersonTile id={wg.table.find((r) => r.playerId === x.playerId)?.userId ?? x.playerId} name={x.name} size={34} bot={x.bot} />
              <span className="min-w-0">
                <b className="block truncate text-row">{firstName(x.name)}{x.bot ? <span className="font-normal text-muted-foreground"> · bot</span> : null}</b>
                <small className="text-detail text-muted-foreground">{x.streak ? `${x.streak} in a row` : "no streak yet"}</small>
              </span>
              <Tally items={poolTally(x, pool.livesOf).filter((it) => it.kind === "lives")} size="md" />
            </button>
          ))}
        </>
      )}
    </Panel>
  );
}


/** Your season (piece 6, games-intent.md §4): one door to your sheet under the move, carrying the last episode you've seen: a lineup's
 *  points by episode as a spark and "+1 Ep 5", a pool's last pick as its face, ticked or crossed. It takes the recap row's place (Scores
 *  is a tab away) and Week by week's. */
function YourSeason({ show, wg, drill, news }: LeagueProps & { gl: GlanceM }) {
  const you = wg.you;
  if (!you) return null;
  const weeks = you.weeks ?? [];
  const picks = (you.picks ?? []).filter((k) => k.correct !== null);
  const last = weeks.at(-1) ?? null;
  const pick = picks.at(-1) ?? null;
  if (!last && !pick) return null;
  const face = pick ? wg.cast.find((c) => c.id === pick.castawayId) : null;
  return (
    <button type="button" data-your-season data-week-by-week onClick={() => drill.open({ kind: "person", playerId: you.playerId, episode: null })} className="nd-press mt-3 flex min-h-14 w-full items-center gap-3 rounded-[4px] bg-card px-3.5 py-2.5 text-left">
      <b className="flex min-w-0 flex-1 items-center gap-2 text-row">
        {news && <span className="type-kicker rounded-[2px] bg-good px-1.5 text-good-foreground">New</span>}
        Your season
      </b>
      {last ? (
        <>
          <Spark points={weeks.slice(-6).map((w) => w.total)} />
          <span className="text-detail text-muted-foreground">
            <b className="type-num text-num-row text-foreground">{signed(last.total)}</b> {epTitle(show.words, last.episode, "short")}
          </span>
        </>
      ) : pick ? (
        <span className="flex items-center gap-2.5 text-detail text-muted-foreground">
          <span className="relative">
            <Face src={face?.photo ?? null} name={face?.name} className="size-[30px] rounded-[3px] text-[12px]" />
            {/* A lost pick's cross is the quiet tag, never red (red is for leaving: not for a streak, piece 6's own rule). */}
            <i aria-label={pick.correct ? "stayed" : "went home"} className={`absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full text-[10px] font-black not-italic ${pick.correct ? "bg-good text-good-foreground" : "bg-quiet-tag text-quiet-tag-foreground"}`}>{pick.correct ? "✓" : "✕"}</i>
          </span>
          {/* The face with its name (faces always with names). */}
          <span>
            <b className="font-bold text-foreground">{firstName(face?.name)}</b> · {guessedAt(wg, you.playerId, pick.episode) ? `our guess, ${epName(show.words, pick.episode, "short")}` : epTitle(show.words, pick.episode, "short")}
          </span>
        </span>
      ) : null}
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

function RecapLine({ show, wg, gl, news, second, onTab }: LeagueProps & { gl: GlanceM; second: TabKey; onTab: (t: TabKey) => void }) {
  const L = gl.last;
  // A bank (round e3b, R4): the night in the bank's terms, what the bets did and the bank after, or that there were none.
  const bankQ = useGameQuestions(show.header?.seasonId ?? null, wg.leagueId, null, wg.page.facts.bank != null && !!gl.you);
  const night = bankQ.data?.bank?.nights.find((x) => x.episode === L.ep) ?? null;
  // Nothing before the game's own start (lane 3 part 5: "Ep 5: 0 points · T1" on a game that starts with Ep 6).
  // (Nor of an episode whose answers are still to be got.)
  if (L.ep < 1 || L.ep < (wg.from ?? 1) || wg.toGet?.episode === L.ep || (!gl.you && gl.design.measure !== "hearts")) return null;
  // Out of a pool before this episode (round e3p): it wasn't your night at all, never "your pick went home" and no place.
  const poolMe = gl.you ? poolOf(wg, show)?.by.get(gl.you.playerId) : null;
  const wasOut = !!poolMe && poolMe.out != null && poolMe.out < L.ep;
  const guessed = guessedAt(wg, gl.you?.playerId, L.ep);
  const what = night
    ? // With bonus bets: a night they covered says so, and a night with no bets that they lapsed.
      `${night.staked ? (night.net === 0 && night.covered > 0 ? `your free chips covered ${whole(night.covered)}` : signed(night.net)) : night.lapsed > 0 ? "no bets, your free chips went unused" : "no bets"} · bank ${whole(night.after)}`
    : gl.design.last === "result"
      ? `${({ W: "beat", L: "lost to", T: "tied" } as Record<string, string>)[L.words] ?? L.words} ${L.vs ?? ""}${L.score ? `, ${L.score}` : ""}`
      : gl.design.last === "night"
        ? L.words === "No pick" ? "no pick" : L.words === "Out" ? (gl.design.goal === "alive" ? "out of lives" : "out") : `${guessed ? "our guess" : "your pick"} ${L.words.toLowerCase()}`
        : gl.design.last === "lives"
          ? L.words
          : `${L.words}${L.unit ? ` ${L.unit === "pts" || L.unit === "pt" ? (/^[+−-]?1$/.test(L.words) ? "point" : "points") : L.unit}` : ""}`;
  const where = wasOut || gl.design.measure === "hearts" || !gl.you ? "" : ` · ${gl.design.value === "record" ? recordWords(gl.you.record) : gl.you.tied ? `tied ${ord(gl.you.place)}` : ord(gl.you.place)}${L.moved ? ` · ${L.moved > 0 ? "up" : "down"} ${Math.abs(L.moved)}` : ""}`;
  const whose = second === "picks" ? "picks" : second === "answers" || second === "couch" ? (wg.page.facts.bank != null ? "bets" : "answers") : second === "matchup" ? "matchups" : "scores";
  return (
    <button type="button" data-recap onClick={() => ((resultsOpenAt = second === "matchup" && wg.h2h ? L.ep : resultsOpenAt), onTab(second))} className="nd-press mt-3 flex w-full items-center justify-between gap-2.5 rounded-[12px] bg-card px-3.5 py-3 text-left">
      <span className="min-w-0">
        <b className="flex items-center gap-2 text-row">
          {news && <span className="type-kicker rounded-[2px] bg-good px-1.5 text-good-foreground">New</span>}
          {epTitle(show.words, L.ep, "short")}: {wasOut ? "you were out" : what}
          {where}
        </b>
        <small className="text-detail text-muted-foreground">
          {guessed && gl.design.last !== "night" ? `${WE_GUESSED} · everyone’s ${whose}` : <>Everyone&apos;s {whose} for {epName(show.words, L.ep, "short")}</>}
        </small>
      </span>
      <ChevronRight className="size-5 flex-none" aria-hidden />
    </button>
  );
}

// ---------- everyone's results ----------

function EpHead({ show, ep, eps, onStep, title, chip, merge = false, times = null, lock = null }: { show: ShowData; ep: number; eps: number[]; onStep: (n: number) => void; title?: string; chip?: string | null; /** The first episode after the merge (lane 3, §F). */ merge?: boolean; /** Its points multiplied (lane 4, A19): "Double points", a quiet tag as the merge's. */ times?: string | null; /** An episode not played yet: when it locks, where Final sits. */ lock?: string | null }) {
  const at = eps.indexOf(ep);
  const early = show.episodes?.episodes.find((e) => e.number === ep)?.stage === "early";
  return (
    <div className="-mt-0.5 mb-2.5 flex items-center gap-1.5">
      <button type="button" aria-label="The episode before" data-ep-prev disabled={at <= 0} onClick={() => onStep(eps[at - 1])} className="nd-press grid size-9 place-items-center rounded-full disabled:opacity-30">
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <b className={`text-body ${chip ? "flex-none whitespace-nowrap" : ""}`}>{title ?? epTitle(show.words, ep, "short")}</b>
      <button type="button" aria-label="The episode after" data-ep-next disabled={at < 0 || at >= eps.length - 1} onClick={() => onStep(eps[at + 1])} className="nd-press grid size-9 place-items-center rounded-full disabled:opacity-30">
        <ChevronRight className="size-5" aria-hidden />
      </button>
      {/* A played twist (slice 6): what it did to this episode and whose it was, beside the stamp. */}
      {chip && <span data-ep-twist className="type-num inline-flex h-[24px] min-w-0 items-center truncate whitespace-nowrap rounded-[4px] bg-secondary px-[7px] text-num-row font-black">{chip}</span>}
      {/* The season's turn, a quiet tag on its episode (lane 3, l3-shape.md §F), in the tag style of "Double points". */}
      {merge && <span data-ep-merge className="ml-auto inline-grid h-[22px] flex-none place-items-center whitespace-nowrap rounded-[3px] bg-secondary px-1.5 text-detail font-semibold text-foreground">Merge</span>}
      {times && <span data-ep-times className={`${merge ? "" : "ml-auto "}inline-grid h-[22px] flex-none place-items-center whitespace-nowrap rounded-[3px] bg-secondary px-1.5 text-detail font-semibold text-foreground`}>{times}</span>}
      {lock != null ? <span data-ep-lock className="ml-auto flex-none text-detail text-muted-foreground">{lock}</span> : <span className={`type-caption ${merge || times ? "" : "ml-auto "}inline-flex h-[22px] flex-none items-center rounded-[4px] px-2 text-badge tracking-[0.04em] ${early ? "text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--edge)]" : "bg-secondary text-foreground"}`}>{early ? "So far" : "Final"}</span>}
    </div>
  );
}

// A night's tag: good for a win; everything else the quiet tag (piece 6's shape: a yellow tag was a second yellow beside the move, and
// a red one said leaving for a lost streak or a miss: Prime Time's One Move and Red Is For Leaving rules).
const ATAG: Record<string, string> = { good: "bg-good/20 text-good", chy: "bg-quiet-tag text-quiet-tag-foreground", bad: "bg-quiet-tag text-quiet-tag-foreground" };
function Awards({ list }: { list: { tag: string; tone: string; text: string }[] }) {
  if (!list.length) return null;
  return (
    <div data-awards className="mb-2.5 grid gap-1.5">
      {list.map((a) => (
        // A long tag (a typed question) wraps inside the card, its words under it; a short one keeps them beside it; none, the sentence alone.
        <p key={a.tag || a.text} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[14.5px] leading-[1.35]">
          {a.tag && <span className={`max-w-full rounded-[4px] px-1.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-[0.05em] ${ATAG[a.tone] ?? "bg-secondary text-muted-foreground"}`}>{a.tag}</span>}
          <span className="min-w-0 grow basis-40">{a.text}</span>
        </p>
      ))}
    </div>
  );
}

function ResultsTab(p: LeagueProps & { gl: GlanceM; kind: "scores" | "picks" | "answers"; /** Your own "Not yet" on the next episode's page opens My pick. */ onMine?: () => void }) {
  const { show, wg, gl } = p;
  // A pool's Picks steps one past the last result: the next episode, its own page (piece 6 shape §4, BACKLOG 575.2): who has picked,
  // sealed until it locks. Lane 5, C7: a game of questions' Answers too, who has answered.
  const byCalls = p.kind === "answers" && gl.design.value === "calls" && !!show.header;
  const nextEp = byCalls ? (wg.call?.episode ?? wg.plays.next?.episode ?? null) : (wg.plays.next?.episode ?? null);
  const ahead = (p.kind === "picks" || p.kind === "answers") && nextEp != null && !wg.plays.episodes.includes(nextEp) ? nextEp : null;
  const eps = ahead != null ? [...wg.plays.episodes, ahead] : wg.plays.episodes;
  // While picks are open it opens on the next episode (A3), then on the latest decided one; a row that names an episode (My answers'
  // last episode, C6) opens on it.
  const [ep, setEp] = useState(() => {
    const at = resultsOpenAt;
    resultsOpenAt = null;
    if (at != null && eps.includes(at)) return at;
    // The episode the page was opened from (`?ep=`), once: a step or another tab after it is yours.
    const url = typeof window === "undefined" ? null : new URL(window.location.href);
    const asked = Number(url?.searchParams.get("ep"));
    if (asked && eps.includes(asked)) return asked;
    const open = p.kind === "answers" ? gl.now.state === "due" || gl.now.state === "set" : wg.pick ? wg.pick.open : true;
    return ahead != null && open ? ahead : gl.through;
  });
  const tp = p.kind === "scores" ? p.twist?.played.find((x) => x.episode === ep && x.twist) : null;
  const chip = tp ? `${tp.name ?? "A twist"} · ${tp.by ? `${tp.by.name}'s twist` : "nobody chose"}` : null;
  if (!eps.length || gl.through < 1)
    return (
      <Panel>
        <p className="text-row text-muted-foreground">{oneGame(wg) && wg.from ? `Everyone's picks show here once ${epName(show.words, wg.from, "short")} locks, and their points once it's played.` : "Nothing counted yet, as far as you've watched."}</p>
      </Panel>
    );
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <section data-results={p.kind} className="rounded-[4px] bg-card p-3.5">
        <EpHead show={show} ep={ep} eps={eps} onStep={setEp} lock={ep === ahead ? lockWords(p) || "Not locked yet" : null} title={ep === ahead ? epTitle(show.words, ep, "short") : p.kind === "picks" ? `${epTitle(show.words, ep, "short")}: who picked whom` : p.kind === "answers" ? `${epTitle(show.words, ep, "short")}: ${wg.page.facts.bank != null ? "answers and stakes" : byCalls ? "who called what" : "who said what"}` : undefined} chip={chip} merge={wg.merge === ep} times={!chip && wg.plays.times?.[ep] ? timesWords(wg.plays.times[ep]) : null} />
        {byCalls ? <CallsSaid key={ep} target={{ seasonId: show.header!.seasonId, couchId: show.couch?.id ?? null, episode: ep, label: show.header!.show.name, solo: !show.couch }} /> : ep === ahead ? <NextPicks {...p} ep={ep} onMine={p.onMine} said={p.kind === "answers"} /> : p.kind === "picks" ? <PickedBody {...p} ep={ep} /> : p.kind === "answers" ? (onlyStory(wg) ? null : <SaidBody {...p} ep={ep} />) : outlastOf(wg) ? <OutlastNight show={show} wg={wg} gl={gl} ep={ep} drill={p.drill} /> : gl.main === "card" && show.header ? <BingoNight key={ep} target={{ seasonId: show.header.seasonId, couchId: show.couch?.id ?? null, episode: ep, label: wg.name, solo: !show.couch }} nameOf={(uid, n) => { const r = wg.table.find((x) => x.userId === uid); return r ? r.name.split(" ")[0] : n; }} cards /> : wg.season?.worth ? <MarketNight wg={wg} gl={gl} ep={ep} drill={p.drill} /> : <BoxBody {...p} ep={ep} />}
      </section>
      {/* "What happened in Episode 4": who said what and how each came out, with the ways to settle what's open (story/page.tsx). */}
      {p.kind === "answers" && onlyStory(wg) && ep !== ahead && <StoryInline key={ep} seasonId={show.header!.seasonId} leagueId={wg.leagueId} episode={ep} />}
      {/* A pool's every pick, the face grid that was Standings' (lane 4, l4-shape.md A7). */}
      {p.kind === "picks" && wg.page.main === "ladder" && gl.field.length > 1 && (
        <section data-every-pick className="rounded-[4px] bg-card p-3.5">
          <h3 className="type-head mb-2">Every pick</h3>
          <SeasonGrid g={wg} m={p.wm} words={show.words} due={gl.now.state === "due"} drill={p.drill} tiles every onPerson={(pid) => (pid === gl.you?.playerId ? p.drill.open({ kind: "person", playerId: pid, episode: null }) : p.drill.open({ kind: "you-them", playerId: pid }))} />
        </section>
      )}
    </div>
  );
}

/** A game of season calls only: every question asked once, nothing picked or drafted (lane 5, C12 to C14). */
function seasonCallsGame(wg: GameView): boolean {
  const qs = wg.page.questions ?? [];
  return wg.page.get === "none" && wg.page.facts.bank == null && qs.length > 0 && qs.every((q) => q.section === "once");
}

/** Calls (C14): the season's calls as one board, never under an episode. */
function CallsTab({ show, wg, gl, drill, over = false }: LeagueProps & { gl: GlanceM; /** On Final: the boot order is Your answers' slots just above, so not again here. */ over?: boolean }) {
  const q = useGameQuestions(show.header?.seasonId ?? null, wg.leagueId, null);
  if (q.isPending) return <div aria-busy className="h-60 rounded-[4px] bg-card" />;
  if (!q.data) return <Panel><p className="type-row text-muted-foreground">Couldn&apos;t load the calls · Try again</p></Panel>;
  return (
    <section data-results="calls" className="rounded-[4px] bg-card p-3.5">
      <CallsBoard d={q.data} cast={wg.cast} people={gl.field} order={!over} onCast={(id) => drill.open({ kind: "cast", id })} />
    </section>
  );
}

/** Standings' "Still in play" for a game of season calls before a point (C13), from the calls read. */
function StillInPlayTab({ show, wg, gl }: { show: ShowData; wg: GameView; gl: GlanceM }) {
  const q = useGameQuestions(show.header?.seasonId ?? null, wg.leagueId, null);
  if (q.isPending) return <div aria-busy className="h-48 rounded-[4px] bg-card" />;
  if (!q.data) return null;
  return <StillInPlay d={q.data} cast={wg.cast} people={gl.field} />;
}

/** The episode a row asked Answers or Scores to open on (lane 5, C6: My answers' "Ep 5: 3 of 4 right" opens Ep 5), read once by the
 *  tab as it opens. */
let resultsOpenAt: number | null = null;

/** What the results bodies need: the show, the game, its glance, the episode, a way to open a door; `compact` on Tonight's board. */
type PlaysProps = { show: ShowData; wg: GameView; gl: GlanceM; ep: number; drill: { open: (d: Door) => void }; compact?: boolean };

/** Everyone's plays an episode with their points, the night's best first; yours with why and your bench. Tap anyone for you and them. */
function BoxBody({ wg, gl, drill, ep, show, compact = false }: PlaysProps) {
  const scoring = useScoringPage();
  const rows = playsOf(gl, wg, ep);
  const order = [...rows].sort((a, b) => Number(b.played) - Number(a.played) || b.total - a.total);
  const castOf = (id: string) => wg.cast.find((c) => c.id === id);
  // The one start the episode's line names ("Only you started Jenna"), so your why doesn't say it twice.
  // (Never of a guess put in for somebody: nobody picked it.)
  const awards = awardsOf(wg, rows.filter((r) => !guessedAt(wg, r.person.playerId, ep)));
  const lonely = awards.find((a) => a.tag === "Only one" && a.text.startsWith("Only you "));
  const lone = lonely ? (rows.find((x) => x.person.you)?.plays.find((y) => lonely.text.includes(` ${firstName(castOf(y.id)?.name)} `))?.id ?? null) : null;
  const places: number[] = [];
  for (let i = 0; i < order.length; i++) places.push(i > 0 && order[i].total === order[i - 1].total ? places[i - 1] : i + 1);
  // Side bets that paid in this episode, kept as history since they were dropped (BACKLOG 607): in the row's total, so said under it.
  const bets = (pid: string) => wg.bets?.episodes.find((e) => e.episode === ep)?.points[pid] ?? 0;
  return (
    <>
      {/* A game played on a card: that episode's card, each objective ticked or not, above everyone's picks. */}
      {!compact && (wg.season?.goals ? <GoalsNight wg={wg} gl={gl} ep={ep} /> : wg.card?.days.find((d) => d.episode === ep) && <CardStrip show={show} wg={wg} day={wg.card.days.find((d) => d.episode === ep)!} played onCast={(id) => drill.open({ kind: "cast", id, episode: ep })} />)}
      {/* Weeks won: the night's best is who won the episode. */}
      {/* One tag, the one the rows can't say (piece 6, games-intent.md §4): the night's best is the top row and your bench is in your row. */}
      <Awards
        list={awards
          .map((a, i) => (i === 0 && gl.design.value === "weeks" ? (rows.some((r) => r.total > 0) ? { ...a, tag: `Won ${epName(show.words, ep, "short")}` } : { ...a, tag: "", text: wg.card ? "Nobody hit a goal" : "Nobody scored" }) : a))
          .filter((a) => a.tag !== "The night" && a.tag !== "Left on your bench")
          // "Only Sam started Jenna · +4.5": one sentence, no tag (the cold read: "ONLY ONE" was a riddle).
          .map((a) => (a.tag === "Only one" ? { ...a, tag: "", text: a.text.replace(/ \(([^)]+)\)$/, " · $1") } : a))}
      />
      <div className="border-t border-border">
        {order.map((r, i) => {
          const place = places[i];
          const you = r.person.you;
          const plays = (
            <span className="flex gap-1">
              {r.played ? (
                r.plays.map((x) => {
                  const c = castOf(x.id);
                  return (
                    // A 28px face at 2px, its first name under it, the points under that (games-shape §6; faces always with names).
                    <span key={x.id} data-box-face={firstName(c?.name)} className="grid min-w-10 justify-items-center gap-0.5">
                      <span className="relative block">
                        <Face src={c?.photo ?? null} name={c?.name} className={`size-7 rounded-[2px] text-[12px] ${c?.left && (c.out ?? 99) <= ep ? "grayscale" : ""}`} />
                        {x.captain && <CaptainTag times={x.captain} size="small" />}
                      </span>
                      <small className={compact ? "whitespace-nowrap text-badge font-semibold leading-tight text-muted-foreground" : "type-kicker min-w-0 max-w-full text-center text-muted-foreground"}>{compact ? firstName(c?.name) : <FitName px={11}>{firstName(c?.name)}</FitName>}</small>
                      <small className={`type-num text-[12px] ${x.pts > 0 ? "text-good" : "text-muted-foreground"}`}>{x.pts ? signed(x.pts) : "0"}</small>
                    </span>
                  );
                })
              ) : (
                <span className="text-detail text-muted-foreground">{goneBefore(wg, r.person.playerId, ep) ? "Out by then" : wg.lineup || r.bench.length ? "No lineup" : wg.page.places.some((x) => x.startsWith("move:pick")) || gl.design.value === "streak" ? "No pick" : "Nothing this episode"}</span>
              )}
            </span>
          );
          const body = (
            <>
              <span className="type-num text-center text-num-row text-muted-foreground">{r.played ? place : "–"}</span>
              <PersonTile id={r.person.userId ?? r.person.playerId} name={r.person.name} size={30} you={you} bot={r.person.bot} />
              {/* Names stay whole ("Sharonda", never "SHARO…"): short of room (a long one, 320 px, big text), the plays drop under; the faces lay
                  over the names at 320. */}
              <span className="col-[3/5] flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                <span className="min-w-0">
                  <b className="block text-row">{you ? "You" : r.person.first}</b>
                  {guessedAt(wg, r.person.playerId, ep) && <small data-guessed className="block text-detail text-muted-foreground">our guess</small>}
                </span>
                {plays}
              </span>
              <b className={`type-num text-right text-num ${r.total < 0 ? "text-muted-foreground" : r.total === 0 ? "text-muted-foreground" : ""}`}>{r.played ? signed(r.total) : ""}</b>
              {/* The door's chevron at the row's end, as every door's (games-shape §6). */}
              {(!you || (r.played && hasScoring(wg))) && !compact ? <ChevronRight className="size-4 text-muted-foreground" aria-hidden /> : <span />}
            </>
          );
          return you ? (
            // Your episode's points, tapped: Scoring, on what made them (scoring-page.tsx). Nowhere else to go from Tonight's compact row.
            <YourBox key={r.person.playerId} onWhy={!compact && r.played && hasScoring(wg) ? () => scoring.openOn(wg, ep) : null}>
              {body}
              {r.played && !compact && (
                <div className="col-[2/-1] mt-1.5 text-detail text-muted-foreground" data-box-why>
                  {/* Why, for a starter who scored; who scored on your bench (piece 6: the zeros are the faces' own 0s above). */}
                  {/* Lane 2 (l2-shape.md §G): a multiplied line says by how much ("Jelly +9 (×2)"); a start nobody else made that
                      paid, "only you", where the episode's line above doesn't already say it. */}
                  {r.plays.filter((x) => x.pts !== 0).map((x) => (
                    <p key={x.id} className="my-0.5">
                      <b className="text-foreground">
                        {firstName(castOf(x.id)?.name)} {signed(x.pts)}
                        {x.times ? ` (×${num(x.times)})` : ""}
                      </b>{" "}
                      {x.why.join(", ")}
                      {x.pts > 0 && lone !== x.id && !guessedAt(wg, r.person.playerId, ep) && rows.every((o) => o === r || !o.plays.some((y) => y.id === x.id)) ? " · only you" : ""}
                    </p>
                  ))}
                  {/* "Ori +2 on your bench": the cold read asked whether "Bench · Ori +2" counted. */}
                  {r.bench.some((b) => b.pts !== 0) && <p className="my-0.5">{benchWords(r.bench, (id) => firstName(castOf(id)?.name))} {wg.page.facts.best != null ? "didn't count" : "on your bench"}</p>}
                  {bets(r.person.playerId) !== 0 && (
                    <p className="my-0.5" data-box-bets={bets(r.person.playerId)}>
                      <b className="text-foreground">Side bets {signed(bets(r.person.playerId))}</b>
                    </p>
                  )}
                </div>
              )}
            </YourBox>
          ) : (
            <button key={r.person.playerId} type="button" data-box-row={r.person.first} onClick={() => drill.open({ kind: "you-them", playerId: r.person.playerId })} className="nd-press grid w-full grid-cols-[18px_30px_minmax(0,1fr)_auto_36px_16px] items-center gap-x-1.5 border-b border-border py-2 text-left">
              {body}
              {/* Everyone's bench (lane 2, l2-shape.md §B; the user, 2026-12-19: "Sometimes we want to know who we left on the bench,
                  or what other players left on their bench"): who sat and scored, in yours' grammar; nothing when the bench scored 0. */}
              {r.played && !compact && r.bench.some((x) => x.pts !== 0) && (
                <span data-box-bench className="col-[3/-1] mt-1 text-detail text-muted-foreground">
                  {benchWords(r.bench, (id) => firstName(castOf(id)?.name))} on the bench
                </span>
              )}
              {r.played && !compact && bets(r.person.playerId) !== 0 && (
                <span data-box-bets={bets(r.person.playerId)} className="col-[3/-1] mt-1 text-detail text-muted-foreground">
                  Side bets {signed(bets(r.person.playerId))}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Your row in an episode's plays: a way to what made your number where the game has a Scoring page. */
function YourBox({ onWhy, children }: { onWhy: (() => void) | null; children: ReactNode }) {
  const cls = "grid w-full grid-cols-[18px_30px_minmax(0,1fr)_auto_36px_16px] items-center gap-x-1.5 border-b border-border shadow-[inset_0_2px_0_var(--foreground)] bg-[linear-gradient(90deg,color-mix(in_srgb,var(--foreground)_12%,transparent),transparent_75%)] py-2 text-left";
  return onWhy ? (
    <button type="button" data-box-row="you" onClick={onWhy} className={`nd-press ${cls}`}>
      {children}
    </button>
  ) : (
    <div data-box-row="you" className={cls}>
      {children}
    </div>
  );
}

/** A lineup row's line (lane 2, l2-shape.md §C; the catalog's `player-scoring` G): the season's points, then the last episode's split by
 *  its sign in this game, in Standings' and Your season's grammar with a sign on every row ("7.5 points · +4 −1 Ep 5", "+0 Ep 5": lane 2
 *  part 3, the main session's note), the for in green and the against in Ember. */
function SplitLine({ total, weeks, words }: { total: number; weeks: ReturnType<typeof scoringWeeks>; words: ShowData["words"] }) {
  const last = weeks?.at(-1) ?? null;
  return (
    <span data-split>
      {plural(total, "point")}
      {last && last.plus <= 0 && last.minus >= 0 && ` · +0 ${epName(words, last.episode, "short")}`}
      {last && (last.plus > 0 || last.minus < 0) && (
        <>
          {" · "}
          {last.plus > 0 && <b className="font-semibold text-good">+{num(last.plus)}</b>}
          {last.plus > 0 && last.minus < 0 && " "}
          {last.minus < 0 && <b className="font-semibold text-chart-1">−{num(-last.minus)}</b>} {epTitle(words, last.episode, "short")}
        </>
      )}
    </span>
  );
}

const sparkLabel = (weeks: NonNullable<ReturnType<typeof scoringWeeks>>, words: ShowData["words"]) =>
  weeks.slice(-5).map((w) => `${epName(words, w.episode, "short")} ${splitWords(w)}`).join(", ");

/** A bench that scored, in words: the most first, at most three, then "+1 more" ("Ori +4, Devin +2"). */
function benchWords(bench: { id: string; pts: number }[], name: (id: string) => string): string {
  const scored = bench.filter((b) => b.pts !== 0).sort((a, b) => b.pts - a.pts);
  return scored.slice(0, 3).map((b) => `${name(b.id)} ${signed(b.pts)}`).join(", ") + (scored.length > 3 ? ` +${scored.length - 3} more` : "");
}

/** Everyone who chose the same, past three of them (l7-p18-twelve-shape.md T4): each face with its name beside it, you first, wrapping. */
function ChoseIt({ people, className = "" }: { people: { key: string; id: string; name: string; first: string; you: boolean; bot?: boolean; /** A word after the name ("also": their second pick). */ tail?: string | null; onOpen?: () => void }[]; className?: string }) {
  return (
    <span data-chose={people.length} className={`mt-1 flex flex-wrap gap-x-3 ${className}`}>
      {[...people]
        .sort((a, b) => Number(b.you) - Number(a.you))
        .map((p) => {
          const body = (
            <>
              <PersonTile id={p.id} name={p.name} size={20} bot={p.bot} />
              <span className={`text-detail ${p.you ? "font-bold" : "font-semibold text-muted-foreground"}`}>{p.you ? "You" : p.first}</span>
              {p.tail && <small className="text-detail text-muted-foreground">{p.tail}</small>}
            </>
          );
          return p.onOpen ? (
            <button key={p.key} type="button" data-picker={p.first} aria-label={`You and ${p.first}`} onClick={p.onOpen} className="nd-press flex h-9 items-center gap-1.5">
              {body}
            </button>
          ) : (
            <span key={p.key} data-picker={p.you ? "you" : p.first} className="flex h-9 items-center gap-1.5">
              {body}
            </span>
          );
        })}
    </span>
  );
}

/** A pool's night: who picked whom, grouped by castaway, stayed or went home; who hasn't played it; the next episode's count. */
function PickedBody({ show, wg, gl, drill, ep, compact = false }: PlaysProps) {
  const { groups, none } = pickedOf(gl, ep);
  const castOf = (id: string) => wg.cast.find((c) => c.id === id);
  const out = groups.filter((x) => x.ok === false);
  // "Your, Jordan's and Alex's streaks ended: Carter, Maggie and Danny went home" (one list of whose, one of who).
  const and = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const whose = out.flatMap((x) => x.people.map((q) => (q.you ? "Your" : `${q.first}'s`))).sort((a, b) => Number(b === "Your") - Number(a === "Your"));
  // Past three they're counted (l7-p18-twelve-shape.md T3): "Your streak and 6 more ended".
  const many = whose.length > 3 ? (whose[0] === "Your" ? `Your streak and ${whose.length - 1} more` : `${whose.length} streaks`) : null;
  const streaks = out.length ? `${many ?? `${and(whose.map((w, i) => (i && w === "Your" ? "your" : w)))} streak${whose.length > 1 ? "s" : ""}`} ended: ${and(out.map((x) => firstName(castOf(x.id)?.name)))} went home` : "Everyone who picked stayed in";
  // A pool on lives says the night with what it cost (A12): "Carter went home · Riley lost a life · Jordan's lives ran out, bought back
  // in for 2 points"; a mulligan that saved someone says so.
  const costs = wg.table.flatMap((r) => {
    const k = r.picks.find((x) => x.episode === ep);
    if (!k) return [];
    const who = r.you ? "You" : firstName(r.name);
    if (typeof k.boughtBack === "number") return [`${r.you ? "Your" : `${who}'s`} lives ran out, bought back in for ${plural(k.boughtBack, "point")}`];
    if (k.lifeLost) return [k.lives === 0 ? `${r.you ? "Your" : `${who}'s`} lives ran out` : `${who} lost a life`];
    if (k.forgiven) return [`${r.you ? "Your" : `${who}'s`} mulligan saved ${r.you ? "you" : "them"}`];
    return [];
  });
  // Yours first, then how many it happened to (T3).
  const told = (() => {
    if (costs.length <= 3) return costs;
    const k = (r: (typeof wg.table)[number]) => r.picks.find((x) => x.episode === ep);
    const count = (hit: (x: NonNullable<ReturnType<typeof k>>) => boolean) => wg.table.filter((r) => !r.you && !!k(r) && hit(k(r)!)).length;
    const n = (c: number, one: string, more: string) => (c ? `${c} ${c === 1 ? one : more}` : null);
    const bought = count((x) => typeof x.boughtBack === "number");
    const out0 = count((x) => typeof x.boughtBack !== "number" && !!x.lifeLost && x.lives === 0);
    const lost = count((x) => typeof x.boughtBack !== "number" && !!x.lifeLost && x.lives !== 0);
    const saved = count((x) => typeof x.boughtBack !== "number" && !x.lifeLost && !!x.forgiven);
    return [...costs.filter((c) => /^You/.test(c)), n(lost, "other lost a life", "others lost a life"), n(bought, "bought back in", "bought back in"), n(out0, "ran out of lives", "ran out of lives"), n(saved, "saved by a mulligan", "saved by mulligans")].filter((x): x is string => !!x);
  })();
  const lives = !!poolOf(wg, show)?.livesOf;
  // A night nobody picked says so (lane 7 part 8: "Everyone who picked stayed in" over "No pick for it: you, Sam, Riley, Jordan").
  const story = !groups.length ? `Nobody picked for ${epName(show.words, ep, "short")}` : lives && out.length ? [`${and(out.map((x) => firstName(castOf(x.id)?.name)))} went home`, ...told].join(" · ") : lives && !out.length ? "Everyone who picked stayed in" : streaks;
  const next = wg.plays.next?.set ? Object.values(wg.plays.next.set).filter(Boolean).length : 0;
  return (
    <>
      <Awards list={[{ tag: "The night", tone: out.length ? "quiet" : "good", text: story }]} />
      {groups.map((x) => {
        const c = castOf(x.id);
        return (
          <div key={x.id} data-picked={firstName(c?.name)} className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-2.5 border-t border-border py-2">
            <button type="button" aria-label={c?.name} onClick={() => drill.open({ kind: "cast", id: x.id, episode: ep })}>
              <Face src={c?.photo ?? null} name={c?.name} className={`size-11 rounded-[2px] text-body ${x.ok === false ? "grayscale" : ""}`} />
            </button>
            <span className="min-w-0">
              <b className="block text-row">{firstName(c?.name)}</b>
              <small className={`text-detail font-bold ${x.ok ? "text-good" : x.ok === false ? "text-live" : "text-muted-foreground"}`}>{x.ok ? "Stayed" : x.ok === false ? "Went home" : "Not decided yet"}</small>
            </span>
            {/* Past three, their own line under the castaway, each face with its name beside it (T4: seven of them lay over "Eric"). */}
            {x.people.length > 3 ? (
              <ChoseIt className="col-span-3 pl-[54px]" people={x.people.map((q) => ({ key: q.playerId, id: q.userId ?? q.playerId, name: q.name, first: q.first, you: q.you, bot: isBotSeatId(wg, q.playerId), tail: x.also.includes(q.playerId) && x.also.length < x.people.length ? "also" : null, onOpen: q.you ? undefined : () => drill.open({ kind: "you-them", playerId: q.playerId }) }))} />
            ) : (
            /* Each picker's face with their first name under it, yours "You" (PFD 1, 9: whose faces?). */
            <span className="flex flex-wrap justify-end gap-x-1.5 gap-y-1">
              {/* A second pick (A12) under its castaway: the face with "also" after the name. */}
              {x.people.map((q) =>
                q.you ? (
                  <span key={q.playerId} data-picker="you" className="grid justify-items-center gap-1 pt-1">
                    <PersonTile id={q.userId ?? q.playerId} name={q.name} size={28} you />
                    <small className="type-kicker text-foreground">{x.also.includes(q.playerId) ? "You also" : "You"}</small>
                  </span>
                ) : (
                  <button key={q.playerId} type="button" data-picker={q.first} aria-label={`You and ${q.first}`} onClick={() => drill.open({ kind: "you-them", playerId: q.playerId })} className="nd-press grid min-w-11 justify-items-center gap-1 pt-1">
                    <PersonTile id={q.userId ?? q.playerId} name={q.name} size={28} bot={isBotSeatId(wg, q.playerId)} />
                    <small className="type-kicker text-muted-foreground">{x.also.includes(q.playerId) ? `${q.first} also` : q.first}</small>
                  </button>
                )
              )}
            </span>
            )}
          </div>
        );
      })}
      <GuessedFor people={wg.table.filter((r) => r.picks.some((k) => k.episode === ep && k.guessed))} />
      {none.length > 0 && groups.length > 0 && <p className="mt-2.5 text-detail text-muted-foreground">No pick for it: {none.map((q) => (q.you ? "you" : q.first)).join(", ")}</p>}
      {wg.plays.next && !compact && (
        <p className="mt-2.5 text-detail text-muted-foreground">
          <b className="text-foreground">{epTitle(show.words, wg.plays.next.episode, "short")}:</b> {next} of {gl.field.length} have picked · Picks show when it locks
        </p>
      )}
    </>
  );
}

/** The next episode's own page in a pool's Picks (piece 6 shape §4): who has picked, in the ladder's order, sealed until it locks. Your
 *  own "Not yet" is a door to My pick (no yellow: the tab's dot carries it). */
function NextPicks({ show, wg, gl, ep, onMine, said = false }: PlaysProps & { onMine?: () => void; said?: boolean }) {
  const set = wg.plays.next?.set ?? {};
  // The game's own noun (its tabs', glance.ts tabsOf): bets, rankings, calls or answers.
  const qs = wg.page.questions;
  const noun = wg.page.facts.bank != null ? "bets" : qs.length === 1 && qs[0].control === "confidence" ? "rankings" : qs.length && (qs.every((q) => q.section === "once") || qs.some((q) => q.control === "calls")) ? "calls" : "answers";
  // Nudge beside someone's "Not yet" (A3: moved here from the ladder, where it cut Nine Lives' lines).
  const { nudgeable, nudgeChip } = useNudge(show, wg);
  const rows = [...gl.field].sort((a, b) => a.place - b.place);
  return (
    <div data-next-picks={ep} className="nd-nudge-in-r">
      {/* One gate with the watch along's door (A4): everyone's pick shows at the lock, as the episode plays. */}
      <p className="mb-1 text-detail text-muted-foreground">{gl.now.state === "locked" || gl.now.state === "none" ? `Locked · ${said ? noun : "picks"} show as it plays` : said ? `${noun.charAt(0).toUpperCase()}${noun.slice(1)} show once it starts` : "Picks show once it starts"}</p>
      {rows.map((q) => {
        const picked = !!set[q.playerId];
        const body = (
          <>
            <PersonTile id={q.userId ?? q.playerId} name={q.name} size={34} you={q.you} bot={q.bot} />
            <b className="min-w-0 truncate text-body">{q.you ? "You" : q.first}</b>
            <span className={`ml-auto text-body-small ${picked ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{picked ? (said ? (noun === "bets" ? "Bet placed" : noun === "rankings" ? "Ranked" : noun === "calls" ? "Called" : "Answered") : "Picked") : "Not yet"}</span>
            {!picked && !q.you && nudgeable(q) && nudgeChip(q)}
          </>
        );
        return q.you && !picked && onMine ? (
          <button key={q.playerId} type="button" data-next-pick="you" onClick={onMine} className="nd-press flex min-h-14 w-full items-center gap-2.5 border-t border-border text-left shadow-[inset_0_2px_0_var(--foreground)]">
            {body}
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </button>
        ) : (
          <div key={q.playerId} data-next-pick={q.you ? "you" : q.first} className={`flex min-h-14 items-center gap-2.5 border-t border-border ${q.you ? "shadow-[inset_0_2px_0_var(--foreground)]" : ""}`}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

/** A game of questions' night: who said what, grouped by answer, the right one marked; who didn't answer. From the answers read, which
 *  holds everyone's answers once a question has locked, as far as you've seen. */
function SaidBody({ show, wg, gl, drill, ep }: PlaysProps) {
  const seasonId = show.header?.seasonId ?? null;
  const q = useGameQuestions(seasonId, wg.leagueId, ep);
  const d = q.data;
  if (q.isPending) return <div aria-busy className="h-40 animate-pulse rounded-[6px] bg-secondary/60" />;
  const closed = (d?.questions ?? []).filter((x) => x.status === "closed" && x.people.length);
  if (!d || !closed.length) return <p className="text-[14.5px] text-muted-foreground">Nobody&apos;s answers to show for {epName(show.words, ep, "short")} yet.</p>;
  const faces = new Map([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, c]));
  // A parlay (slice 6): its questions as one, a row a person (both answers, what hit), before any other question.
  const parlay = (wg.page.facts.parlays ?? []).find((pl) => pl.of.length > 1 && pl.of.every((id) => closed.some((x) => x.id === id))) ?? null;
  const rest = parlay ? closed.filter((x) => !parlay.of.includes(x.id)) : closed;
  // Whoever answered none of them (they joined after the lock) is said once at the foot, not under every question.
  const plain = rest.filter((x) => !x.people.some((pp) => stakeOf(pp.answer) != null));
  // And whoever we guessed for on every one of them: once at the foot too.
  const allGuessed = rest.length > 1 ? gl.field.filter((f) => rest.every((x) => x.people.some((pp) => pp.playerId === f.playerId && pp.guessed))) : [];
  const guessedHere = (x: (typeof rest)[number]) => <GuessedFor people={x.people.filter((p) => p.guessed && !allGuessed.some((f) => f.playerId === p.playerId))} />;
  const silent = plain.length > 1 ? gl.field.filter((f) => !plain.some((x) => x.people.some((pp) => pp.playerId === f.playerId))) : [];
  return (
    <>
      {parlay && <ParlaySaid wg={wg} gl={gl} ep={ep} times={parlay.times} qs={parlay.of.map((id) => closed.find((x) => x.id === id)!)} faces={faces} />}
      {rest.map((x) => {
        const groups = new Map<string, { key: string; said: unknown; right: boolean | null; people: typeof x.people }>();
        for (const pp of x.people) {
          const a = answerOf(pp.answer);
          // Several names in any order are one answer.
          const key = typeof a === "string" ? a : JSON.stringify(Array.isArray(a) && (x.answer === "person" || x.answer === "group") ? [...a].sort() : a);
          const grp = groups.get(key) ?? { key, said: a, right: pp.right, people: [] };
          grp.people.push(pp);
          groups.set(key, grp);
        }
        const list = [...groups.values()].sort((a, b) => Number(b.right === true) - Number(a.right === true) || b.people.length - a.people.length);
        const right = x.people.filter((pp) => pp.right);
        const nameOf = (key: string) => faces.get(key)?.name ?? key.replace(/^"|"$/g, "");
        // An answer in words, whatever its kind ("Jelly", "Over 5.5", "Yes"): never as it's stored.
        const said1 = (v: unknown) => answerWords({ ...x, wager: null }, v, faces);
        const state = x.verdict?.state ?? "waiting";
        // An answer of several parts (the final three, an order): what was right is said whole, never a row for each part.
        const many = (x.pick ?? 1) > 1 || !!x.each || x.people.some((pp) => typeof answerOf(pp.answer) === "object");
        const trio = many && !x.each && (x.answer === "person" || x.answer === "group");
        // The right answer, even when nobody said it ("nobody"), first.
        const answerIds = rightIds(x, x.verdict);
        if (!many) for (const id of answerIds) if (!groups.has(id)) list.unshift({ key: id, said: id, right: true, people: [] });
        // Lane 5, C32: a ranking, where each put the boot: a row a person, a 1-to-N scale with a dot at the boot's place, the points.
        if (x.answer === "confidence" && answerIds.length) {
          const n = Math.max(1, ...x.people.map((pp) => (Array.isArray(pp.answer) ? pp.answer.length : 0)));
          return (
            <div key={x.id} data-said={x.id} data-rank-dots className="mb-2">
              <b className="type-row mb-1 block">{answerIds.map((id) => firstName(nameOf(id))).join(" and ")} went home</b>
              {[...x.people]
                .sort((a2, b2) => Number(b2.you) - Number(a2.you) || (b2.earned ?? 0) - (a2.earned ?? 0))
                .map((pp) => {
                  const list = Array.isArray(pp.answer) ? (pp.answer as string[]) : [];
                  const at = list.findIndex((id) => answerIds.includes(id));
                  const e = pp.earned ?? 0;
                  return (
                    <button
                      key={pp.playerId}
                      type="button"
                      data-rank-person={pp.name}
                      onClick={() => toast(`${pp.you ? "Your" : `${firstName(pp.name)}'s`} order: ${list.map((id) => firstName(nameOf(id))).join(", ")}`, { ms: 8000 })}
                      className="nd-press grid min-h-11 w-full grid-cols-[72px_minmax(0,1fr)_40px] items-center gap-x-2.5 border-t border-border py-1.5 text-left first-of-type:border-t-0"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <PersonTile id={pp.userId ?? pp.playerId} name={pp.name} size={20} you={pp.you} bot={isBotSeatId(wg, pp.playerId)} />
                        <b className="min-w-0 flex-1 font-semibold">
                          <FitLine sizes={[13, 12, 11, 10, 9]}>{pp.you ? "You" : firstName(pp.name)}</FitLine>
                        </b>
                      </span>
                      <span aria-label={at >= 0 ? `ranked ${at + 1} of ${n}` : "not ranked"} className="relative h-4">
                        <i aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-border" />
                        {Array.from({ length: n }, (_, i) => (
                          <i key={i} aria-hidden className="absolute top-1/2 h-1.5 w-px -translate-y-1/2 bg-border" style={{ left: `${(i / Math.max(1, n - 1)) * 100}%` }} />
                        ))}
                        {at >= 0 && (
                          <i aria-hidden className={`absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${e > 0 ? "bg-good" : "bg-muted-foreground"} ${pp.you ? "outline-2 outline-offset-1 outline-foreground" : ""}`} style={{ left: `${(at / Math.max(1, n - 1)) * 100}%` }} />
                        )}
                      </span>
                      <b className={`type-num text-right text-num-row ${e > 0 ? "text-good" : "text-muted-foreground"}`}>{e ? signed(e) : "0"}</b>
                    </button>
                  );
                })}
              <small className="type-small mt-1 block text-muted-foreground">Surest on the left · tap someone for their order</small>
              {guessedHere(x)}
            </div>
          );
        }
        // Beat the Bot (slice 5): you and the bot, first; the bot's call at the foot.
        const bot = x.bot?.called && x.bot.answer != null ? x.bot : null;
        const me = x.people.find((pp) => pp.you);
        const vsBot = bot && me ? (me.right && !bot.right ? "You beat the bot" : !me.right && bot.right ? "The bot beat you" : me.right ? "You both had it" : "Neither of you had it") : null;
        const botKey = bot ? (typeof bot.answer === "string" ? bot.answer : JSON.stringify(bot.answer)) : "";
        // Who goes home: the answer is who went, the rest stayed (round 3's wording); and who didn't answer, said once at the foot.
        const home = /goes home|voted out|leaves/i.test(x.ask);
        const said = new Set(x.people.map((pp) => pp.playerId));
        const none = gl.field.filter((f) => !said.has(f.playerId) && !silent.includes(f));
        // Nobody called what we guessed for them: the credit's for who answered.
        const calledIt = right.filter((pp) => !pp.guessed);
        const callers = someNamed([...calledIt].sort((a, b) => Number(b.you) - Number(a.you)).map((pp) => (pp.you ? "You" : firstName(pp.name))), x.people.length, "Everyone");
        const went = andWords(answerIds.map((id) => firstName(nameOf(id))));
        // Still to settle (as far as you've seen) or off: nobody has been right or wrong yet, so it says what it waits for.
        // Lane 5, C8: one line a verdict (an only-right question's one, a tie said once); a plain call keeps "called it".
        const story =
          state !== "known" || many
            ? verdictWords(x, d, faces)
            : x.share === "only" || (x.settle as { tie?: string } | null)?.tie === "all"
              ? verdictLine(x, d, faces)
              : calledIt.length
                ? `${callers} called it${home && answerIds.length ? `: ${went} went home` : ""}${calledIt[0].earned ? ` · +${calledIt[0].earned}` : ""}`
                : !answerIds.length
                  ? "Nobody saw it coming"
                  : x.answer === "person" || x.answer === "group"
                    ? `Nobody saw ${went} coming`
                    : `${verdictWords(x, d, faces)}. Nobody called it`;
        // Lane 5, C9: a question the couch's own answers settle shows what settled it, the answers it counted and how many gave each.
        const tally = (x.settle as { by?: string } | null)?.by === "players" ? ((x.verdict as { tally?: { answer: unknown; n: number }[] } | null)?.tally ?? null) : null;
        // A bank with stakes (slice 5, the mock's state-dials-stakes~answers): a row a person, their answer, their stake and what it did.
        if (x.people.some((pp) => stakeOf(pp.answer) != null))
          return (
            <div key={x.id} data-said={x.id} data-said-stakes className="mb-2">
              {/* Lane 5, C30: what happened, once, over the bets (the rule sentence after them went). */}
              {/* Each block headed by what happened, once (a bet that didn't settle says so here, every stake back). */}
              <b data-said-happened className="type-row mb-1 block">
                {answerIds.length
                  ? /goes home|voted out|leaves/i.test(x.ask) && faces.has(answerIds[0])
                    ? `${answerIds.map((id) => firstName(nameOf(id))).join(" and ")} went home`
                    : faces.has(answerIds[0])
                      ? `${x.ask} ${answerIds.map((id) => firstName(nameOf(id))).join(" and ")}`
                      : `${x.ask} ${said1(answerIds[0]).charAt(0).toUpperCase()}${said1(answerIds[0]).slice(1)}`
                  : `${x.ask} ${offReason((x.verdict as { why?: string } | null)?.why || "No result")} · every stake back`}
              </b>
              {[...x.people]
                .sort((a2, b2) => Number(b2.you) - Number(a2.you) || (b2.earned ?? 0) - (a2.earned ?? 0))
                .map((pp) => {
                  const a = answerOf(pp.answer);
                  // A split bet (two picks): "Stephenie or Angelina", the face of the right one when there is one (the user, 2026-12-12).
                  const two = Array.isArray(a) && a.length > 1 ? (a as string[]) : null;
                  const rightIn = two?.find((id) => answerIds.includes(id));
                  const f = typeof a === "string" ? faces.get(a) : two ? faces.get(rightIn ?? two[0]) : null;
                  const st = stakeOf(pp.answer) ?? 0;
                  const e = pp.earned ?? 0;
                  return (
                    <div key={pp.playerId} className="grid grid-cols-[34px_minmax(0,1fr)_auto_44px] items-center gap-x-2.5 border-t border-border py-2 first:border-t-0">
                      <PersonTile id={pp.userId ?? pp.playerId} name={pp.name} size={34} you={pp.you} bot={isBotSeatId(wg, pp.playerId)} />
                      <span className="min-w-0">
                        <b className="block truncate text-body">{pp.you ? "You" : firstName(pp.name)}</b>
                        <small className="text-detail text-muted-foreground">
                          {two ? two.map((id) => firstName(nameOf(id))).join(" or ") : f ? firstName(f.name) : said1(a) || "No answer"}
                          {st && x.answer !== "ticket" ? ` · ${whole(st)}` : ""}
                          {e < 0 && (d.covered?.[pp.playerId] ?? 0) > 0 ? " · from free chips" : ""}
                        </small>
                      </span>
                      {f ? <Face src={f.photo} name={f.name} out={pp.right === true} className={`size-11 rounded-[8px] ${pp.right ? "grayscale" : ""}`} /> : <span />}
                      <b className={`type-num text-right text-num ${e > 0 ? "text-good" : "text-muted-foreground"}`}>{e ? signed(Math.round(e)) : "0"}</b>
                    </div>
                  );
                })}
            </div>
          );
        return (
          <div key={x.id} data-said={x.id} className="mb-2">
            {vsBot && (
              <p data-vs-bot className="mb-2 flex items-center gap-2 text-body font-bold">
                {vsBot === "You beat the bot" && <span className="rounded-[4px] bg-good px-2 py-0.5 text-[12px] font-extrabold uppercase tracking-[0.06em] text-good-foreground">Won</span>}
                {vsBot}
              </p>
            )}
            <Awards list={[{ tag: x.ask, tone: state !== "known" ? "" : calledIt.length ? "good" : "bad", text: story }]} />
            {tally && tally.length > 0 && (
              <div data-said-tally className="mb-1 mt-1">
                <b className="type-label text-muted-foreground">The couch said</b>
                <span className="mt-1.5 flex flex-wrap gap-2.5">
                  {tally.map((t) => {
                    const id = typeof t.answer === "string" ? t.answer : "";
                    const f = faces.get(id);
                    return (
                      <span key={id || String(t.answer)} data-tally={id} className="grid w-16 justify-items-center gap-0.5">
                        {f ? <Face src={f.photo} name={f.name} className="size-8 rounded-[2px] text-detail" /> : <b className="type-row">{said1(t.answer)}</b>}
                        <small className="min-w-0 max-w-full text-center text-detail font-semibold">{f ? <FitName px={13}>{firstName(f.name)}</FitName> : ""}</small>
                        <b className="type-num text-num-row">{t.n}</b>
                      </span>
                    );
                  })}
                </span>
                <b className="type-label mt-2.5 block text-muted-foreground">Everyone&apos;s guesses</b>
              </div>
            )}
            {list.map((grp) => {
              const face = faces.get(grp.key);
              // Past three, their own line under the answer, named (T4).
              const crowd = grp.people.length > 3;
              const people = crowd ? (
                <ChoseIt className={trio && Array.isArray(grp.said) ? "col-span-2" : face ? "col-span-3 pl-[54px]" : "col-span-2"} people={grp.people.map((pp) => ({ key: pp.playerId, id: pp.userId ?? pp.playerId, name: pp.name, first: firstName(pp.name), you: pp.you, bot: isBotSeatId(wg, pp.playerId) }))} />
              ) : (
                <span className="flex flex-wrap justify-end gap-1">
                  {grp.people.length ? (
                    grp.people.map((pp) => <PersonTile key={pp.playerId} id={pp.userId ?? pp.playerId} name={pp.name} size={28} you={pp.you} bot={isBotSeatId(wg, pp.playerId)} />)
                  ) : (
                    <small className="text-detail text-muted-foreground">nobody</small>
                  )}
                </span>
              );
              // Several people named (the final three): each a face with their name under it, ticked once it's known.
              if (trio && Array.isArray(grp.said)) {
                const ids = grp.said as string[];
                return (
                  <div key={grp.key} data-said-many={ids.length} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 border-t border-border py-2">
                    <span className="-ml-2 flex min-w-0 flex-wrap gap-x-2 gap-y-1.5">
                      {ids.map((id) => {
                        const f = faces.get(id);
                        const hit = state === "known" && answerIds.includes(id);
                        const name = said1([id]);
                        return (
                          <button key={id} type="button" aria-label={`${f?.name ?? name}${hit ? ", right" : ""}`} onClick={() => f && drill.open({ kind: "cast", name: f.name })} className="grid w-[60px] justify-items-center gap-1">
                            <Face src={f?.photo ?? null} name={f?.name} className={`size-11 rounded-[8px] text-body ${state === "known" && !hit ? "opacity-50" : ""}`} />
                            <small className={`min-w-0 max-w-full text-center text-detail font-bold ${hit ? "text-good" : state === "known" ? "text-muted-foreground" : ""}`}>
                              <FitName px={13}>{hit ? `${name}\u00a0✓` : name}</FitName>
                            </small>
                          </button>
                        );
                      })}
                    </span>
                    {people}
                  </div>
                );
              }
              return (
                <div key={grp.key} className={`grid items-center gap-x-2.5 border-t border-border py-2 ${face ? "grid-cols-[44px_minmax(0,1fr)_auto]" : "min-h-11 grid-cols-[minmax(0,1fr)_auto]"}`}>
                  {face && (
                    <button type="button" aria-label={face.name} onClick={() => drill.open({ kind: "cast", name: face.name })}>
                      <Face src={face.photo} name={face.name} className="size-11 rounded-[8px] text-body" />
                    </button>
                  )}
                  <span className="min-w-0">
                    <b className={`block text-row ${many ? "leading-snug" : "truncate"}`}>{said1(grp.said)}</b>
                    {grp.right !== null && x.answer !== "pairs" && <small className={`text-detail font-bold ${grp.right ? "text-good" : "text-muted-foreground"}`}>{grp.right ? (many ? "Right ✓" : "The answer ✓") : home ? "Stayed" : "Not it"}</small>}
                  </span>
                  {people}
                </div>
              );
            })}
            {guessedHere(x)}
            {none.length > 0 && (
              <p data-said-none className="pb-2 pt-1 text-detail text-muted-foreground">
                No answer: {none.map((f) => (f.you ? "you" : f.first)).join(", ")}
              </p>
            )}
            {bot && (
              <div data-bot-call className="mt-1 grid grid-cols-[44px_minmax(0,1fr)_auto_auto] items-center gap-x-2.5 border-t-2 border-dashed border-border pt-2.5">
                <span className="grid size-11 place-items-center rounded-[8px] bg-foreground text-background">
                  <BotIcon className="size-6" aria-hidden />
                </span>
                <span className="min-w-0">
                  <b className="block text-row">The bot</b>
                  <small className="text-detail text-muted-foreground">said {said1(bot.answer)}</small>
                </span>
                {faces.get(botKey) ? <Face src={faces.get(botKey)!.photo} name={faces.get(botKey)!.name} className="size-9 rounded-[6px]" /> : <span />}
                <b className={`type-num text-num-row ${bot.right ? "text-good" : "text-muted-foreground"}`}>{bot.right ? "right" : bot.right === false ? "wrong" : "to settle"}</b>
              </div>
            )}
          </div>
        );
      })}
      <GuessedFor people={allGuessed} />
      {silent.length > 0 && (
        <p data-said-silent className="pb-2 pt-1 text-detail text-muted-foreground">
          Answered none: {silent.map((f) => (f.you ? "you" : f.first)).join(", ")}
        </p>
      )}
      {/* Bonus bets (the user, 2026-12-11): each bet's line above is what it did by itself; what the night's bonus bets covered of its
          losing stakes is said once here, so the lines add up to the night. */}
      {/* Only while something this episode is still open: a settled night has nothing waiting. */}

    </>
  );
}

type SaidQ = NonNullable<ReturnType<typeof useGameQuestions>["data"]>["questions"][number];
type SaidFace = { id: string; name: string; photo?: string | null };
const TIMES_WORD: Record<number, string> = { 2: "double", 3: "triple" };

/** A parlay's night (the mock's state-more-parlay~answers): a row a person, their answers with a tick on each right one, PARLAY ×N on
 *  whoever got them all, their night's points; then what each question came to and who hit, said once. */
function ParlaySaid({ wg, gl, ep, times, qs, faces }: { wg: GameView; gl: GlanceM; ep: number; times: number; qs: SaidQ[]; faces: Map<string, SaidFace> }) {
  const totals = new Map(playsOf(gl, wg, ep).map((r) => [r.person.playerId, r.total]));
  const words = (a: unknown) => {
    const v = answerOf(a);
    if (typeof v !== "string") return "";
    const f = faces.get(v);
    return f ? firstName(f.name) : v.charAt(0).toUpperCase() + v.slice(1);
  };
  const rows = gl.field
    .map((f) => {
      const ans = qs.map((x) => x.people.find((pp) => pp.playerId === f.playerId) ?? null);
      return { f, ans, hit: ans.every((a) => a?.right === true), total: totals.get(f.playerId) ?? ans.reduce((n, a) => n + (a?.earned ?? 0), 0) };
    })
    .sort((a, b) => b.total - a.total);
  const hits = rows.filter((r) => r.hit);
  const all = qs.length === 2 ? "both" : `all ${qs.length}`;
  const said = qs
    .map((x) => {
      const r = (x.verdict as { right?: unknown } | null)?.right;
      const ids = (Array.isArray(r) ? r : [r]).filter((y): y is string => typeof y === "string");
      if (!ids.length) return null;
      return /goes home|voted out|leaves/i.test(x.ask) ? `${ids.map(words).join(" and ")} went home.` : `${x.ask} ${ids.map(words).join(" and ")}.`;
    })
    .filter(Boolean);
  return (
    <div data-said-parlay className="mb-2">
      {rows.map(({ f, ans, hit, total }) => {
        const faceId = ans.map((a) => answerOf(a?.answer)).find((v) => typeof v === "string" && faces.has(v)) as string | undefined;
        const face = faceId ? faces.get(faceId)! : null;
        const gone = !!face && ans.some((a) => a?.right === true && answerOf(a.answer) === faceId);
        return (
          <div key={f.playerId} data-parlay-row={f.playerId} className="grid grid-cols-[34px_minmax(0,1fr)_auto_48px] items-center gap-x-2.5 border-t border-border py-2 first:border-t-0">
            <PersonTile id={f.userId ?? f.playerId} name={f.name} size={30} you={f.you} bot={f.bot} />
            <span className="min-w-0">
              <b className="flex items-center gap-2 text-body">
                <span className="truncate">{f.you ? "You" : f.first}</span>
                {hit && <span data-parlay-hit className="type-caption flex-none rounded-[4px] bg-good/20 px-1.5 text-[11.5px] tracking-[0.06em] text-good">Parlay ×{num(times)}</span>}
              </b>
              <small className="text-detail text-muted-foreground">
                {ans.some(Boolean)
                  ? ans.map((a, i) => (
                      <span key={i}>
                        {i > 0 && " · "}
                        {a ? words(a.answer) : "–"}
                        {a?.right && <span className="text-good"> ✓</span>}
                      </span>
                    ))
                  : "Didn't answer"}
              </small>
            </span>
            {face ? <Face src={face.photo ?? null} name={face.name} out={gone} className={`size-11 rounded-[8px] ${gone ? "grayscale" : ""}`} /> : <span />}
            <b className={`type-num text-right text-num ${total > 0 ? "text-good" : total < 0 ? "text-live" : "text-muted-foreground"}`}>{total ? signed(total) : "0"}</b>
          </div>
        );
      })}
      <p className="mt-2 text-[14.5px] leading-snug text-muted-foreground">
        {said.join(" ")} {hits.length ? `${hits.map((r) => (r.f.you ? "You" : r.f.first)).join(" and ")} got ${all}: ${all} counted ${TIMES_WORD[times] ?? `×${num(times)}`}.` : `Nobody got ${all}.`}
      </p>
    </div>
  );
}

/** Head to head's results tab (Sleeper's Matchup): this episode's pair, starter against starter, then the other matchups and who's next. */
function MatchupTab(p: LeagueProps & { gl: GlanceM }) {
  const { show, wg, gl, drill } = p;
  const l = wg.matchups?.last ?? null;
  const rows = playsOf(gl, wg, l?.episode ?? gl.through);
  const me = rows.find((r) => r.person.you);
  const them = rows.find((r) => r.person.playerId === l?.opponent);
  const castOf = (id: string) => wg.cast.find((c) => c.id === id);
  const n = Math.max(me?.plays.length ?? 0, them?.plays.length ?? 0);
  const a = [...(me?.plays ?? [])].sort((x, y) => y.pts - x.pts);
  const b = [...(them?.plays ?? [])].sort((x, y) => y.pts - x.pts);
  const slot = (x: (typeof a)[number] | undefined) =>
    x ? (
      <button type="button" onClick={() => drill.open({ kind: "cast", id: x.id, episode: l?.episode })} className="grid min-w-0 grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-x-1.5 text-left">
        <span className="relative block overflow-hidden rounded-[8px]">
          <Face src={castOf(x.id)?.photo ?? null} name={castOf(x.id)?.name} className="size-9 text-detail" />
          {x.captain && <CaptainTag times={x.captain} size="small" />}
        </span>
        <span className="min-w-0">
          <b className="block text-[13.5px]">
            <FitName px={13.5}>{firstName(castOf(x.id)?.name)}</FitName>
          </b>
          {/* Two lines: every one of six read "Zero votes at Rou…". */}
          <small className="line-clamp-2 text-badge leading-tight text-muted-foreground">{x.why[0] ?? "—"}</small>
        </span>
        <b className={`type-num text-num-row ${x.pts > 0 ? "text-good" : "text-muted-foreground"}`}>{x.pts ? signed(x.pts) : "0"}</b>
      </button>
    ) : (
      <span className="flex min-h-9 items-center text-detail text-muted-foreground">No one left to start</span>
    );
  // The week in words, in the ink (lane 2, l2-shape.md §D: "You lost it" in grey was the page's quietest thing).
  const gap = me && them ? num(Math.abs(me.total - them.total)) : "";
  // A playoff game level on points goes to whoever had the better season (lane 7 part 11: "You won by 0").
  const by = gap === "0" ? ` on the ${LEVEL_WORDS}` : ` by ${gap}`;
  const result = l?.result === "win" ? `You won${by}` : l?.result === "loss" ? `${them?.person.first ?? "They"} won${by}` : l?.result === "tie" ? "Tied" : "";
  const restOf = (r: (typeof rows)[number]) => (r.plays.length ? Math.round((r.total - r.plays.reduce((t, x) => t + x.pts, 0)) * 10) / 10 : 0);
  const benchLine = (r: typeof me) => (r && r.bench.some((x) => x.pts !== 0) ? `${benchWords(r.bench, (id) => firstName(castOf(id)?.name))} on the bench` : null);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      {l && me && them ? (
        <section data-results="matchup" className="rounded-[14px] bg-card p-3.5">
          <EpHead show={show} ep={l.episode} eps={[l.episode]} onStep={() => {}} title={`${epTitle(show.words, l.episode, "short")} · You and ${them.person.first}`} />
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <span className="flex items-center gap-2">
              <PersonTile id={me.person.userId ?? me.person.playerId} name={me.person.name} size={34} you />
              <b className="type-num text-num">{signed(me.total)}</b>
            </span>
            <span data-matchup-result className={`text-center text-row font-bold leading-tight ${l.result === "win" ? "text-good" : "text-foreground"}`}>{result}</span>
            <span className="flex items-center justify-end gap-2">
              <b className="type-num text-num">{signed(them.total)}</b>
              <PersonTile id={them.person.userId ?? them.person.playerId} name={them.person.name} size={34} bot={them.person.bot} />
            </span>
          </div>
          <div className="mt-2.5">
            {Array.from({ length: n }, (_, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 border-t border-border py-1.5">
                {slot(a[i])}
                {slot(b[i])}
              </div>
            ))}
            {/* The points no starter carries (predictions, the rest), so the rows add up to the totals (the check: +10.5 over 8.5). */}
            {(restOf(me) !== 0 || restOf(them) !== 0) && (
              <div data-matchup-rest className="grid grid-cols-2 gap-2 border-t border-border py-1.5 text-detail text-muted-foreground">
                {[me, them].map((r) => (
                  <span key={r.person.playerId} className="flex justify-between gap-2">
                    <span>Beside the lineup</span>
                    <b className="type-num">{restOf(r) ? signed(restOf(r)) : "0"}</b>
                  </span>
                ))}
              </div>
            )}
            {/* Both benches, each under its side (lane 2: head to head's E, "both lineups side by side with their benches"). */}
            {(benchLine(me) || benchLine(them)) && (
              <div data-matchup-bench className="grid grid-cols-2 gap-2 border-t border-border py-1.5 text-detail text-muted-foreground">
                <span>{benchLine(me) ?? "Nothing on the bench"}</span>
                <span>{benchLine(them) ?? "Nothing on the bench"}</span>
              </div>
            )}
          </div>
          <button type="button" data-versus-open onClick={() => drill.open({ kind: "you-them", playerId: them.person.playerId })} className="mt-1 inline-flex min-h-11 items-center gap-0.5 text-[13.5px] font-bold">
            The whole season between you and {them.person.first}
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </section>
      ) : (
        !gl.you && gl.through > 0 ? (
          // Someone who only watches has no pair of their own: the episode's matchups, all of them (the census, 2026-12-02).
          <section data-results="matchups" className="rounded-[14px] bg-card p-3.5">
            <EpHead show={show} ep={gl.through} eps={[gl.through]} onStep={() => {}} title={`${epTitle(show.words, gl.through, "short")}: the matchups`} />
            <EpisodeGames g={wg} episode={gl.through} unit={show.words.episode.toLowerCase()} onOpen={(pid) => drill.open({ kind: "matchup", playerId: pid, episode: gl.through })} />
          </section>
        ) : null
      )}
      {/* The other matchups (today's WeekGames), under your pair. */}
      <WeekGames g={wg} words={show.words} onOpen={(pid, ep) => drill.open({ kind: "matchup", playerId: pid, episode: ep })} />
      {wg.matchups?.schedule?.length ? <Schedule show={show} wg={wg} gl={gl} /> : null}
      {gl.now.opponent && (
        <Panel>
          <b className="type-head block">
            {epTitle(show.words, gl.now.ep, "short")} · You and {gl.now.opponent}
          </b>
          <small className="text-detail text-muted-foreground">
            {gl.now.state === "set" ? (wg.pick ? "Your pick's in" : "Your lineup's set") : gl.now.title} · {gl.now.opponent}&apos;s shows when it locks
          </small>
        </Panel>
      )}
    </div>
  );
}

/** Your schedule (lane 2, l2-shape.md §D; the user, 2026-12-19: "it seems like we missing head to head and other variations"): every
 *  regular-season week a row (the episode, who you play or that you sit out, the result in words once you've seen it, "Next" for the
 *  one to come), then the playoffs: its weeks, who's in once seeded, a bracket of pairs as it's played. Your own copy only. */
function Schedule({ show, wg, gl }: { show: ShowData; wg: GameView; gl: GlanceM }) {
  const m = wg.matchups!;
  const who = (pid: string | null) => (pid ? (gl.field.find((x) => x.playerId === pid) ?? null) : null);
  const next = m.next?.episode ?? null;
  const po = m.playoffs;
  const words = (w: (typeof m.schedule)[number]) => {
    const gap = w.points != null && w.against != null ? num(Math.abs(w.points - w.against)) : "";
    if (w.result === "win") return w.stand === "median" ? `Beat the middle by ${gap}` : `Won by ${gap}`;
    if (w.result === "loss") return w.stand === "median" ? `Under the middle by ${gap}` : `Lost by ${gap}`;
    if (w.result === "tie") return "Tied";
    if (w.played) return w.stand === "bye" ? "" : "No result";
    return w.episode === next ? "Next" : "";
  };
  const youOut = !!po?.seeds && !!gl.you && !po.seeds.includes(gl.you.playerId);
  return (
    <section data-schedule aria-label="Your schedule">
      <h2 className="type-label mb-1.5 px-1 text-muted-foreground">Your schedule</h2>
      <div className="rounded-[4px] bg-card">
        {m.schedule.map((w) => {
          const o = who(w.opponent);
          const isNext = w.episode === next;
          return (
            <div key={w.episode} data-schedule-week={w.episode} className={`grid min-h-[48px] grid-cols-[48px_28px_minmax(0,1fr)_auto] items-center gap-x-2.5 border-b border-border px-3 py-1.5 last:border-b-0 ${isNext ? "chosen" : ""}`}>
              <span className="type-num text-num-row text-muted-foreground">{epTitle(show.words, w.episode, "short")}</span>
              {o ? <PersonTile id={o.userId ?? o.playerId} name={o.name} size={28} bot={o.bot} /> : <span />}
              <span className="min-w-0 truncate text-row font-semibold">
                {o ? o.first : <span className="font-normal text-muted-foreground">{w.stand === "bye" ? (w.played ? "You sat out" : "You sit out") : "The middle of everyone"}</span>}
              </span>
              <span className={`text-right text-[13.5px] ${w.result === "win" ? "font-semibold text-good" : isNext ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{words(w)}</span>
            </div>
          );
        })}
        {po && (
          <>
            <p className="type-label border-b border-border px-3 pb-1.5 pt-3 text-muted-foreground">Playoffs · top {po.teams}</p>
            {Array.from({ length: po.rounds }, (_, i) => {
              const ep = po.from + i;
              const round = po.bracket.find((r) => r.episode === ep) ?? null;
              const name = i === po.rounds - 1 ? "Final" : i === po.rounds - 2 ? "Semifinal" : `Round ${i + 1}`;
              const mine = round?.games.find((g) => g.a === gl.you?.playerId || g.b === gl.you?.playerId) ?? null;
              const opp = mine ? who(mine.a === gl.you?.playerId ? mine.b : mine.a) : null;
              const line = mine ? (opp ? `You and ${opp.first}` : "You sit it out") : youOut ? "You're out" : po.seeds ? "" : `Top ${po.teams} go in`;
              return (
                <div key={ep} data-schedule-playoff={ep} className="border-b border-border px-3 py-2 last:border-b-0">
                  <span className="flex items-baseline justify-between gap-3">
                    <b className="text-row font-semibold">
                      {epTitle(show.words, ep, "short")} · {name}
                    </b>
                    <span className="text-detail text-muted-foreground">{line}</span>
                  </span>
                  {round && round.games.length > 0 && (
                    <ul className="mt-1.5 grid gap-1">
                      {round.games.map((g, k) => {
                        const A = who(g.a);
                        const B = who(g.b);
                        const won = (x: string | null) => !!x && g.winner === x;
                        return (
                          <li key={k} className="flex items-center gap-2 text-[13.5px]">
                            {A && <PersonTile id={A.userId ?? A.playerId} name={A.name} size={22} bot={A.bot} you={A.you} />}
                            <span className={won(g.a) ? "font-semibold text-foreground" : "text-muted-foreground"}>{A?.you ? "You" : (A?.first ?? "")}{round.played && B && g.aPoints != null ? <b className="type-num ml-1.5">{num(g.aPoints)}</b> : null}{round.played && B && won(g.a) ? " won" : ""}</span>
                            <span className="text-muted-foreground">and</span>
                            {B && <PersonTile id={B.userId ?? B.playerId} name={B.name} size={22} bot={B.bot} you={B.you} />}
                            <span className={won(g.b) ? "font-semibold text-foreground" : "text-muted-foreground"}>{B ? (B.you ? "You" : B.first) : "a bye"}{round.played && A && B && g.bPoints != null ? <b className="type-num ml-1.5">{num(g.bPoints)}</b> : null}{round.played && A && won(g.b) ? " won" : ""}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>
    </section>
  );
}

/** What keeps a life, by how many of you play: "Two of you right saves the night." */
const savesWords = (wg: GameView, gl: GlanceM) => `${gl.field.length === 1 ? "Right" : `${savers(wg.page.facts.saves ?? "one", gl.field.length)} right`} saves the night.`;

/** Co-op's second tab (lane 4, l4-shape.md A26): the rule once, the couch's lives, then a night a row, newest first: its question,
 *  everyone's answer as their face with the answer under it (right in full ink, wrong faded), and what the night did ("Saved by Riley
 *  and Sam", "Lost a life"). A night with nothing to answer for (nobody went home) says so. */
function CouchTab({ show, wg, gl, drill }: LeagueProps & { gl: GlanceM }) {
  const c = wg.coop;
  if (!c) return null;
  const seat = (id: string) => wg.table.find((r) => r.playerId === id);
  const who = (id: string) => (seat(id)?.you ? "you" : firstName(seat(id)?.name ?? "someone"));
  // (Each one named, where it's several.)
  const answerOf = (a: unknown) => idsOf(a).flatMap((id) => { const x = wg.cast.find((c) => c.id === id); return x ? [firstName(x.name)] : []; }).join(", ") || null;
  const several = (c.nights ?? []).some((n) => n.answers.some((a) => Array.isArray(a.answer) && a.answer.length > 1));
  const nights = [...(c.nights ?? [])].reverse();
  // One question every night is said once, above (own-part.tsx TogetherPart), never cut on every row.
  const one = new Set(nights.map((n) => n.question).filter(Boolean)).size === 1;
  return (
    <div className="grid gap-3">
      <TogetherPart show={show} wg={wg} gl={gl} />
      {!nights.length && <WhoHolds wg={wg} gl={gl} drill={drill} />}
    {nights.length > 0 && <section data-results="couch" className="rounded-[4px] bg-card px-3.5 py-1">
      <ol className="[&>li:first-child]:border-t-0">
        {nights.map((n) => {
          const right = n.answers.filter((a) => a.right && !a.guessed).map((a) => who(a.seat)).sort((a, b) => Number(b === "you") - Number(a === "you"));
          const word = !n.answers.length ? "Nobody went home" : n.saved ? `Saved by ${right.length ? someNamed(right, n.answers.length) : "a lucky guess"}` : "Lost a life";
          return (
            <li key={n.episode} data-couch-night={n.episode} className="border-t border-border py-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <b className="min-w-0 truncate text-row">
                  {epTitle(show.words, n.episode, "short")}
                  {n.question && n.answers.length && !one ? <span className="font-normal text-muted-foreground"> · {n.question}</span> : null}
                </b>
                <span className={`flex-none text-detail font-semibold ${n.saved ? "text-foreground" : "text-muted-foreground"}`}>{word}</span>
              </div>
              {n.answers.length > 0 && (
                <ul className={`mt-2 grid gap-x-2 gap-y-2 ${n.answers.length > 4 ? "grid-cols-3" : "grid-cols-2"}`}>
                  {n.answers.map((a) => {
                    const p = seat(a.seat);
                    const said = answerOf(a.answer);
                    return (
                      <li key={a.seat} data-couch-answer={a.right ? "right" : "wrong"} className="flex min-w-0 items-center gap-2" aria-label={`${p?.you ? "You" : (p?.name ?? "Someone")} said ${said ?? "something"}${a.right ? ", right" : ", wrong"}`}>
                        {/* Right is a tick, never only a brighter name. */}
                        <span className="relative flex-none">
                          <PersonTile id={p?.userId ?? a.seat} name={p?.name ?? ""} size={24} />
                          {a.right && <Check aria-hidden strokeWidth={4} className="absolute -bottom-1 -right-1 size-3.5 rounded-full bg-good p-0.5 text-good-foreground" />}
                        </span>
                        {/* Four fit two and two, each name beside its answer; more go three across, the answer under the name. */}
                        <span className={`flex min-w-0 leading-tight ${several || n.answers.length > 4 ? "flex-col" : "gap-1.5"} ${a.right ? "" : "text-muted-foreground"}`}>
                          <b className="text-detail font-semibold">{p?.you ? "You" : firstName(p?.name ?? "")}</b>
                          <span className="text-detail text-muted-foreground">{said ?? "—"}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <GuessedFor people={n.answers.filter((a) => a.guessed).map((a) => ({ you: !!seat(a.seat)?.you, name: seat(a.seat)?.name ?? "Someone" }))} />
            </li>
          );
        })}
      </ol>
    </section>}
    </div>
  );
}

// ---------- Standings ----------

/** Couch teams in names (lane 2 part 3): your team's place with your teammates, then the gap to the team behind or ahead. */
function teamWords(wg: GameView, gl: GlanceM, me: string): { bold: string; rest: string } | null {
  const T = wg.teams;
  const mine = T?.set ? T.teams.find((t) => t.members.includes(me)) : null;
  if (!T || !mine || T.teams.length < 2) return null;
  const first = (id: string) => (id === me ? "you" : (gl.field.find((x) => x.playerId === id)?.first ?? "someone"));
  const names = (t: { members: string[] }) => teamNamed(t.members.map(first));
  const mates = mine.members.filter((id) => id !== me);
  const tied = T.teams.some((t) => t !== mine && t.place === mine.place);
  // Four of you or more is "Your team" (l7-p18-twelve-shape.md: six names took the plate to three lines).
  const bold = mates.length > 2 ? `Your team is ${tied ? "tied " : ""}${ord(mine.place)}` : `${tied ? "Tied " : ""}${ord(mine.place)}${mates.length ? ` with ${andWords(mates.map(first))}` : ""}`;
  const ahead = T.teams.filter((t) => t.place < mine.place).sort((a, b) => b.place - a.place)[0];
  const behind = T.teams.filter((t) => t.place > mine.place).sort((a, b) => a.place - b.place)[0];
  const gap = (n: number) => plural(Math.round(Math.abs(n) * 10) / 10, "point");
  const rest = ahead ? `${gap(ahead.points - mine.points)} behind ${whoAt(T.teams.filter((t) => t.place === ahead.place).map(names), ahead.place)}` : behind ? `${gap(mine.points - behind.points)} ahead of ${names(behind)}` : "";
  return { bold, rest };
}
const andWords = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

function StandingsTab(p: LeagueProps & { gl: GlanceM; /** Inside Final under the end card (lane 1 part 5): no line repeating who won or your finish. */ atEnd?: boolean; /** Opens another tab (Your answers' nights open Answers at theirs). */ onTab?: (t: TabKey) => void }) {
  const { show, g, wg, wm, gl, drill } = p;
  const opp = gl.now.opponent ? gl.field.find((x) => x.first === gl.now.opponent) : null;
  // The season grid in standings order (round 1's repaint), the cut where the ladder draws it.
  const order = new Map(gl.byPlace.map((x, i) => [x.playerId, i]));
  const all = [...wm.couch.podium, ...wm.couch.rows].sort((a, b) => (order.get(a.playerId) ?? 99) - (order.get(b.playerId) ?? 99));
  const cut = gl.lines.find((l) => l.kind === "cut");
  const gridM: PageModel = { ...wm, couch: { ...wm.couch, podium: [], rows: all, cutAfter: cut ? (cut.after ?? null) : wm.couch.cutAfter } };
  const lineupGame = wg.gameType === "active-roster";
  const solo = gl.field.length === 1;
  const scored = wg.through >= Math.max(1, wg.from ?? 1);
  // A survival pool (round e3p): no places before the first result, the order said once, alone the pool's own yardstick.
  const pool = gl.design.value === "streak" ? poolOf(wg, show) : null;
  const poolMe = pool && gl.you ? (pool.by.get(gl.you.playerId) ?? null) : null;
  const poolWon = pool ? howWonWords(pool.seats, wg.over) : null;
  // A game of season calls before a point (C13): "Still in play" a row a person, no ladder or grid of zeros.
  const teamed = !!wg.teams?.set && wg.teams.teams.length > 1;
  const worth = !!wg.season?.worth;
  const couched = !!wg.coop;
  // A ranking's own picture is where whoever went home sat in it: first, never under a graph every game has.
  const ranks = !solo && wg.page.questions.length === 1 && wg.page.questions[0].control === "confidence";
  const weeksWon = gl.design.value === "weeks" && !solo;
  const callsOnly = seasonCallsGame(wg) && !gl.field.some((x) => x.value !== 0) && !wg.over;
  // Nobody else in it (lane 7 part 19, l7-p19-alone-shape.md S5): your nights where a table of one stood, then yours among everyone on the
  // show. A pool on lives keeps its own card below.
  if (isAlone(wg) && scored && !callsOnly && !poolMe)
    return (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3" data-standings="alone">
        {!p.atEnd && <AloneSeason show={show} wg={wg} gl={gl} onNight={p.onTab ? (n) => ((resultsOpenAt = n), p.onTab!(gl.design.compare === "said" ? "answers" : gl.design.compare === "picked" ? "picks" : "scores")) : undefined} />}
        {wg.page.main === "ladder" && <PoolRuns show={show} wg={wg} gl={gl} drill={drill} />}
        <YoursOnTheShow wg={wg} onCast={(id) => drill.open({ kind: "cast", id })} />
        {worth && <MarketHoldings wg={wg} gl={gl} drill={drill} />}
        {wg.card && <GoalsSeason wg={wg} gl={gl} />}
        <ChangedPart show={show} wg={wg} gl={gl} />
      </div>
    );
  // Head to head between two lineups: everybody's games won, then your season (docs/design-round/h2h-spec.md), and what else counts in it under those.
  if (isDuel(wg) && scored)
    return (
      <div data-standings="season">
        <SeasonTab
          show={show}
          wg={wg}
          place={duelDoors(drill)}
          graph={<Ladder {...p} gl={gl} chartOnly />}
          more={
            <>
              <BountyPanel wg={wg} gl={gl} />
              <ChangedPart show={show} wg={wg} gl={gl} />
              {wg.bot && <BotSeason wg={wg} />}
              {p.atEnd && gl.you && <YourTeamSeason show={show} wg={wg} gl={gl} drill={drill} />}
              <KeptBoard show={show} wg={wg} gl={gl} drill={drill} />
            </>
          }
        />
      </div>
    );
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3" data-standings>
      {/* A game in stages: the Overall line, above the ladder. */}
      {p.stage && g.you && g.from !== null && g.through >= g.from && (
        <p className="text-row" data-game-overall>
          <b className="font-semibold">Overall:</b> {ord(g.you.place)} of {g.players} · {num(g.you.total)} points <span className="text-muted-foreground">(both stages&apos; points add up)</span>
        </p>
      )}
      {gl.design.measure === "pair" && gl.you && opp && (
        <div className="grid grid-cols-[1fr_auto_1fr] items-center rounded-[14px] bg-card p-3 text-center">
          <span className="grid justify-items-center gap-1">
            <PersonTile id={gl.you.userId ?? gl.you.playerId} name={gl.you.name} size={44} you />
            <b>You</b>
            <small className="text-detail text-muted-foreground">{recordWords(gl.you.record)}</small>
          </span>
          <span className="type-label leading-tight text-muted-foreground">
            {epTitle(show.words, gl.now.ep, "short")}
            <br />
            next
          </span>
          <button type="button" onClick={() => drill.open({ kind: "you-them", playerId: opp.playerId })} className="grid justify-items-center gap-1">
            <PersonTile id={opp.userId ?? opp.playerId} name={opp.name} size={44} bot={opp.bot} />
            <b>{opp.first}</b>
            <small className="text-detail text-muted-foreground">{recordWords(opp.record)}</small>
          </button>
        </div>
      )}
      {/* An Outlast (docs/design-round/outlast-page.md): the race, everyone's castaways in or out, in place of the points ladder. */}
      {outlastOf(wg) && <OutlastStandings show={show} wg={wg} gl={gl} drill={drill} />}
      {/* A lineup game (round e3r §4): before anything has scored no ranks (the grid's Set column is the one list); at the end where
          you finished, not a chase; alone, your season against your best lineup instead of a ladder of one. */}
      {pool && solo ? (
        poolMe && (
          <div data-standing-goal="solo" className="rounded-[14px] bg-card p-3.5">
            <b className="block text-[19px] leading-tight">{lastedWords(poolMe, pool.of).replace(/^./, (c) => c.toUpperCase())}</b>
            <span className="mt-1.5 flex items-center gap-2 text-detail text-muted-foreground">
              <Tally items={poolTally(poolMe, pool.livesOf)} size="md" />
              {[standingWords(poolMe), poolMe.best ? `best streak ${poolMe.best}` : null].filter(Boolean).join(" · ")}
            </span>
          </div>
        )
      ) : pool && !scored ? (
        <p className="text-row" data-standing-goal="before">
          <b className="font-semibold">Scoring starts with {epName(show.words, Math.max(1, wg.from ?? 1), "short")}</b>
          {show.upNext?.number === Math.max(1, wg.from ?? 1) && show.upNext.airAt && !wg.ownPace ? ` · ${comingTime(Date.parse(show.upNext.airAt))}` : ""} · no places until then
        </p>
      ) : pool ? (
        // Who won, once it's over; till then the plate says where you stand and the ladder's order needs no sentence (games-intent.md §5).
        poolWon && !p.atEnd && (
          <p className="text-row" data-standing-goal="pool">
            <b className="font-semibold">{poolWon.line}</b>
          </p>
        )
      ) : lineupGame && !scored ? (
        <p className="text-row" data-standing-goal="before">
          <b className="font-semibold">Scoring starts with {epName(show.words, Math.max(1, wg.from ?? 1), "short")}</b>
          {show.upNext?.number === Math.max(1, wg.from ?? 1) && show.upNext.airAt && !wg.ownPace ? ` · ${comingTime(Date.parse(show.upNext.airAt))}` : ""} · no places until then
        </p>
      ) : lineupGame && wg.over && wg.you && !p.atEnd ? (
        <p className="text-row" data-standing-goal="final">
          <b className="font-semibold">{finishLine(wg.table, wg.you)}</b>
        </p>
      ) : wg.waitingOn && wg.you && !wg.you.toPlay?.length ? (
        // Your season played, others' still to come (round e3f's check: a yellow "19 pts to catch Forgetter" offered a chase with nothing
        // left to play): where you stand, plainly, while it waits.
        <p className="text-row text-muted-foreground" data-standing-goal="waiting">
          <b className="font-semibold text-foreground">{gl.standing}</b> · your season&rsquo;s played; it waits on the rest
        </p>
      ) : // Where you stand and the nearest goal are the plate's, right above (games-intent.md §4: no tab repeats it).
      null}
      {/* The game's own part (lane 8 part 4, l8-p4-page-shape.md): the block only this kind of game has, over the ladder; what it says is
          taken off the sections below it. */}
      {scored && <RaceTrack show={show} wg={wg} gl={gl} />}
      {scored && wg.page.facts.cut?.every && <CutsPart show={show} wg={wg} />}
      {scored && ranks && <YourAnswers show={show} wg={wg} gl={gl} onNight={p.onTab ? (n) => ((resultsOpenAt = n), p.onTab!("answers")) : undefined} />}
      {scored && weeksWon && <EpisodesWonPart show={show} wg={wg} gl={gl} onNight={p.onTab && !wg.matchups ? (n) => ((resultsOpenAt = n), p.onTab!("scores")) : undefined} />}
      {scored && worth && <WorthChart show={show} wg={wg} gl={gl} />}
      {scored && couched && <TogetherPart show={show} wg={wg} gl={gl} />}
      {scored && teamed && <TeamCards show={show} wg={wg} gl={gl} drill={drill} />}
      {couched || (teamed && p.atEnd) ? null : callsOnly ? (
        <StillInPlayTab show={show} wg={wg} gl={gl} />
      ) : (
        !outlastOf(wg) && !(lineupGame && (solo || !scored)) && !(pool && (solo || !scored)) && <Ladder {...p} gl={gl} chartOnly={teamed} />
      )}
      {scored && worth && <MarketHoldings wg={wg} gl={gl} drill={drill} />}
      {scored && <SlotsPart show={show} wg={wg} gl={gl} />}
      {scored && wg.card && <GoalsSeason wg={wg} gl={gl} />}
      {/* A pool's season, a row a person (lane 4, l4-shape.md A7 and A9): the run chart, or each night's lives in a game with lives. */}
      {wg.page.main === "ladder" && scored && !solo && <PoolRuns show={show} wg={wg} gl={gl} drill={drill} />}
      {/* Bounties (slice 6): right under the ladder (they're in its totals, not the grid's episodes). */}
      <BountyPanel wg={wg} gl={gl} />
      {!couched && <ChangedPart show={show} wg={wg} gl={gl} />}
      {/* Beat the Bot (slice 5): the bot's season, right under the ladder. */}
      {wg.bot && <BotSeason wg={wg} />}
      {/* Once it's over, your castaways' season under the ladder (lane 7 part 7 (2): My team became Final, so who carried you was gone). */}
      {lineupGame && scored && !solo && p.atEnd && gl.you && !worth && <YourTeamSeason show={show} wg={wg} gl={gl} drill={drill} />}
      {/* Best ball counts each episode's best by itself: nothing is ever left on its bench (lane 3 part 2, W5). Kept at the end (lane 7
          part 7 (2)): the season's bench cost is judged once it's over. */}
      {lineupGame && scored && !solo && !has(wg.page, "badge", "counted") && gl.design.value !== "worth" && <BenchSeason show={show} wg={wg} gl={gl} />}
      {!(gl.design.measure === "hearts") && wg.page.main !== "ladder" && !callsOnly && !worth && !(seasonCallsGame(wg) && wg.over) && (
        <SeasonGrid g={wg} m={gridM} words={show.words} due={gl.now.state === "due"} drill={drill} tiles onPerson={(pid) => (pid === gl.you?.playerId ? drill.open({ kind: "person", playerId: pid, episode: null }) : drill.open({ kind: "you-them", playerId: pid }))} />
      )}
      {/* A game of questions' season for you (lane 7 part 9): each question's nights, what its payoff did, the boot order's slots. */}
      {gl.design.compare === "said" && scored && !solo && gl.you && !ranks && (
        <YourAnswers show={show} wg={wg} gl={gl} onNight={p.onTab ? (n) => ((resultsOpenAt = n), p.onTab!("answers")) : undefined} />
      )}
      {/* Once a pick game is over, your picks' season under its chart (lane 7 part 8: the chart said that you stayed, never who). */}
      {(wg.page.get === "pick" || wg.page.main === "ladder") && scored && !solo && p.atEnd && gl.you && !wg.card && <YourPicks show={show} wg={wg} gl={gl} drill={drill} />}
      {/* The draft board kept (lane 3, l3-shape.md §A): who drafted best, under the season's grid; under Final at the end. */}
      {!solo && <KeptBoard show={show} wg={wg} gl={gl} drill={drill} />}
      {/* A game of season calls, over: everyone's calls beside yours, never a paragraph of yours (lane 8 part 4). */}
      {seasonCallsGame(wg) && p.atEnd && <CallsTab {...p} over />}
    </div>
  );
}

/** A pool's season, a row a person in the ladder's order (lane 4, l4-shape.md A7 and A9). The run chart: a cell an episode, filled where
 *  their pick stayed, an empty outlined cell where the run broke (a mulligan's night stays filled: it kept the run), the best run
 *  underlined; yours in the ink, the others' at 40% with their run now at 75%. In a game with lives, each cell instead a bar of the
 *  lives left after that night (a step a life). A night a mulligan forgave carries a ring cut into its cell. Nothing past the last night you've seen, nothing after
 *  someone went out. A cell opens that night's pick (the castaway's sheet at that episode). */
function PoolRuns({ show, wg, gl, drill }: { show: ShowData; wg: GameView; gl: GlanceM; drill: { open: (d: Door) => void } }) {
  const pool = poolOf(wg, show);
  const of = pool?.livesOf ?? null;
  const from = Math.max(1, wg.from ?? 1);
  const eps = Array.from({ length: Math.max(0, gl.through - from + 1) }, (_, i) => from + i);
  if (!eps.length) return null;
  const rows = [...gl.field].sort((a, b) => a.place - b.place);
  const cell = 18;
  // What the key names: a mulligan's ring and the best run's underline only where a row draws them.
  const picksOf = (playerId: string) => wg.table.find((x) => x.playerId === playerId)?.picks ?? [];
  const forgiven = rows.some((q) => picksOf(q.playerId).some((k) => k.forgiven && eps.includes(k.episode)));
  const longest = !of && rows.some((q) => {
    let run = 0;
    for (const n of eps) {
      const k = picksOf(q.playerId).find((x) => x.episode === n);
      run = k && (k.correct === true || !!k.forgiven || !!k.skipped) && !k.lifeLost ? run + 1 : 0;
      if (run > 1) return true;
    }
    return false;
  });
  // Each cell's tap fills its pitch (20 by 24, no dead gaps between cells): a 44 px target can't fit 13 columns at 390 (A7).
  return (
    <section data-pool-runs={of ? "lives" : "run"} className="rounded-[4px] bg-card p-3.5">
      <h3 className="type-head mb-2.5">{of ? "Lives, episode by episode" : "Every episode"}</h3>
      <div className="overflow-x-auto">
        <div className="grid w-max gap-y-1.5" style={{ gridTemplateColumns: `auto repeat(${eps.length}, ${cell}px)`, columnGap: 2 }}>
          <span />
          {eps.map((n) => (
            <span key={n} className="type-label text-center text-muted-foreground">
              {n}
            </span>
          ))}
          {rows.map((q) => {
            const r = wg.table.find((x) => x.playerId === q.playerId);
            const picks = new Map((r?.picks ?? []).map((k) => [k.episode, k]));
            const out = r?.outAt ?? null;
            // The runs: consecutive nights kept (a mulligan's night keeps it), the best one marked, the run now lit.
            const kept = (n: number) => {
              const k = picks.get(n);
              return !!k && (k.correct === true || !!k.forgiven || !!k.skipped) && !k.lifeLost;
            };
            let best: [number, number] | null = null;
            let start: number | null = null;
            for (const n of [...eps, Infinity]) {
              if (n !== Infinity && kept(n)) start ??= n;
              else if (start != null) {
                const end = n === Infinity ? eps[eps.length - 1] : n - 1;
                if (!best || end - start >= best[1] - best[0]) best = [start, end];
                start = null;
              }
            }
            let now = eps[eps.length - 1] + 1;
            while (now - 1 >= from && kept(now - 1)) now--;
            const ink = q.you ? "var(--foreground)" : "color-mix(in oklab, var(--foreground) 40%, transparent)";
            const lit = q.you ? "var(--foreground)" : "color-mix(in oklab, var(--foreground) 75%, transparent)";
            return (
              <div key={q.playerId} data-run-row={q.you ? "you" : q.first} className="contents">
                <span className={`mr-1 flex min-w-0 max-w-[92px] items-center gap-1.5 ${q.you ? "font-bold" : ""}`}>
                  <PersonTile id={q.userId ?? q.playerId} name={q.name} size={20} you={q.you} bot={q.bot} />
                  <span className="min-w-0 flex-1">
                    <FitLine sizes={[13, 12, 11, 10]}>{q.you ? "You" : q.first}</FitLine>
                  </span>
                </span>
                {eps.map((n) => {
                  const k = picks.get(n);
                  if (out != null && n > out) return <span key={n} />;
                  if (!k || k.correct === null) return <span key={n} className="self-center rounded-[2px]" style={{ height: cell, boxShadow: "inset 0 0 0 1px var(--edge)" }} />;
                  const c = k.castawayId ? wg.cast.find((x) => x.id === k.castawayId) : null;
                  const label = `${epName(show.words, n, "short")} · ${q.you ? "you" : q.first} picked ${c ? firstName(c.name) : "nobody"} · ${k.correct ? "stayed" : "went home"}${k.forgiven ? " · mulligan used" : ""}${k.lifeLost ? " · lost a life" : ""}${typeof k.boughtBack === "number" ? " · bought back in" : ""}`;
                  const open = () => {
                    if (k.castawayId) drill.open({ kind: "cast", id: k.castawayId, episode: n });
                  };
                  if (of) {
                    const left = Math.max(0, Math.min(of, typeof k.lives === "number" ? k.lives : of));
                    return (
                      <button key={n} type="button" aria-label={label} title={label} onClick={open} className="relative flex items-end self-center rounded-[2px] before:absolute before:-inset-x-px before:-inset-y-[4px]" style={{ height: cell, boxShadow: `inset 0 0 0 1px ${k.forgiven ? (q.you ? "var(--foreground)" : "var(--muted-foreground)") : "var(--edge)"}` }}>
                        <i className="block w-full rounded-b-[2px]" style={{ height: (left / of) * cell, background: ink, ...(k.forgiven ? { outline: "1.5px solid var(--card)", outlineOffset: -4 } : {}) }} />
                      </button>
                    );
                  }
                  const on = kept(n);
                  const inBest = !!best && n >= best[0] && n <= best[1] && best[1] > best[0];
                  return (
                    <button key={n} type="button" aria-label={label} title={label} onClick={open} className="relative self-center rounded-[2px] before:absolute before:-inset-x-px before:-inset-y-[4px]" style={{ height: cell, background: on ? (n >= now ? lit : ink) : "transparent", boxShadow: on ? undefined : "inset 0 0 0 1px var(--edge)", ...(on && k.forgiven ? { outline: "1.5px solid var(--card)", outlineOffset: -4 } : {}) }}>
                      {inBest && <i className="absolute inset-x-0 -bottom-1 block h-0.5" style={{ background: q.you ? "var(--foreground)" : lit }} />}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      {/* The cells said once in words (lane 4 part 5's check: shades and boxes with no key). */}
      <p data-runs-key className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-detail text-muted-foreground">
        {of ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <i aria-hidden className="flex h-3.5 w-3 items-end rounded-[1px] shadow-[inset_0_0_0_1px_var(--edge)]"><i className="block h-full w-full rounded-[1px] bg-foreground" /></i>
              <i aria-hidden className="-ml-1 flex h-3.5 w-3 items-end rounded-[1px] shadow-[inset_0_0_0_1px_var(--edge)]"><i className="block h-1/3 w-full rounded-b-[1px] bg-foreground" /></i>
              Lives left after each {show.words.episode.toLowerCase()}
            </span>
            {forgiven && (
              <span className="inline-flex items-center gap-1.5">
                <i aria-hidden className="block h-3.5 w-3 rounded-[1px] bg-foreground [outline:1.5px_solid_var(--card)] [outline-offset:-3px]" />
                Mulligan used
              </span>
            )}
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5">
              <i aria-hidden className="block h-3.5 w-3 rounded-[1px] bg-foreground" />
              Pick stayed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i aria-hidden className="block h-3.5 w-3 rounded-[1px] shadow-[inset_0_0_0_1px_var(--edge)]" />
              Went home or no pick
            </span>
            {longest && (
              <span className="inline-flex items-center gap-1.5">
                <i aria-hidden className="block h-0.5 w-3 bg-foreground" />
                Best run
              </span>
            )}
          </>
        )}
      </p>
    </section>
  );
}

/** Your picks once a pick game is over (lane 7, part 8; l7-p8-page-shape.md): the summary in the game's own terms, a cell a night
 *  (your pick's face, whether it stayed, a second pick small on its corner; picks for points: the faces and the night's points), then
 *  the extras, each with what it did. A night opens its pick, as the chart's cells do. */
function YourPicks({ show, wg, gl, drill }: { show: ShowData; wg: GameView; gl: GlanceM; drill: { open: (d: Door) => void } }) {
  const you = gl.you;
  if (!you) return null;
  const from = Math.max(1, wg.from ?? 1);
  const ep = (n: number) => epName(show.words, n, "short");
  const name = (id: string) => firstName(wg.cast.find((c) => c.id === id)?.name);
  let season: PickSeason;
  if (wg.page.main === "ladder") {
    // Any pool, a plain streak's too (poolOf is the lives pool's only).
    const row = wg.table.find((r) => r.playerId === you.playerId);
    if (!row) return null;
    const seat = poolSeat(row, from, wg.through);
    season = poolSeasonOf({ picks: you.picks, from, through: gl.through, out: seat.out, lives: seat.lives, livesOf: wg.page.facts.lives ?? null, won: you.place === 1, mulligans: wg.page.facts.mulligans, buyback: wg.page.facts.buyback, never: has(wg.page, "badge", "used"), castCount: wg.cast.length, name, ep });
  } else {
    const nights = Array.from({ length: Math.max(0, gl.through - from + 1) }, (_, i) => from + i).map((n) => {
      const r = playsOf(gl, wg, n).find((x) => x.person.you);
      return { episode: n, plays: r?.plays.map((p) => ({ id: p.id, pts: p.pts })) ?? [], total: r?.total ?? 0, times: wg.plays.times?.[n] ?? null };
    });
    season = pointsSeasonOf(nights, you.value, ep);
  }
  if (!season.nights.length) return null;
  const pts = wg.page.main !== "ladder";
  return (
    <section data-your-picks className="rounded-[4px] bg-card p-3.5">
      <h3 className="type-head">Your picks</h3>
      <p data-your-picks-sum className="mt-1 text-detail text-muted-foreground">{season.summary}</p>
      {/* Five a row: a first name whole under each face ("Sharonda" was cut at seven), and two picks' faces apart from the next. */}
      <div className="mt-3 grid grid-cols-5 gap-x-1 gap-y-3">
        {season.nights.map((x) => {
          // The face that decided the night leads (the check: a tick on the first pick while the second cost a life): whoever went
          // home, else your first pick; the other small on its corner. Who went home is greyed; the badge is what the night cost you.
          const first = x.picks.find((p) => p.ok === false) ?? x.picks.find((p) => !p.second) ?? null;
          const second = x.picks.find((p) => p !== first) ?? null;
          const label = `${ep(x.episode)} · ${x.picks.length ? x.picks.map((p) => `${name(p.id)}${p.pts != null ? ` ${signed(p.pts)}` : p.ok === true ? " stayed" : p.ok === false ? " went home" : ""}`).join(", ") : "no pick"}${guessedAt(wg, you.playerId, x.episode) ? ", our guess" : ""}${x.forgiven ? " · mulligan used" : ""}${x.cost && wg.page.facts.lives ? " · lost a life" : ""}${x.points != null ? ` · ${signed(x.points)}` : ""}`;
          return (
            <button key={x.episode} type="button" data-night={x.episode} aria-label={label} title={label} disabled={!first} onClick={() => first && drill.open({ kind: "cast", id: first.id, episode: x.episode })} className="nd-press flex min-h-11 min-w-0 flex-col items-center gap-1 rounded-[3px] disabled:opacity-100">
              <span className="type-caption text-muted-foreground">{x.episode}</span>
              {!x.picks.length ? (
                <span className="grid size-[34px] place-items-center rounded-[3px] shadow-[inset_0_0_0_1px_var(--edge)]" aria-hidden />
              ) : pts ? (
                <span className="flex gap-0.5">
                  {x.picks.map((p) => (
                    <Face key={p.id} src={wg.cast.find((c) => c.id === p.id)?.photo ?? null} name={name(p.id)} className="size-[26px] rounded-[3px]" />
                  ))}
                </span>
              ) : (
                <span className="relative" style={x.forgiven ? { outline: "1.5px solid var(--foreground)", outlineOffset: 2, borderRadius: 3 } : undefined}>
                  <Face src={wg.cast.find((c) => c.id === first!.id)?.photo ?? null} name={name(first!.id)} out={first!.ok === false} className="size-[34px] rounded-[3px]" />
                  {second && <Face src={wg.cast.find((c) => c.id === second.id)?.photo ?? null} name={name(second.id)} out={second.ok === false} className="absolute -bottom-1 -left-1.5 size-5 rounded-[3px] ring-2 ring-card" />}
                  {x.cost !== null && (
                    // A night that cost you is the quiet tag's cross, never red (red is for leaving: YourSeason's rule).
                    <i aria-hidden className={`absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full ${x.cost ? "bg-quiet-tag text-quiet-tag-foreground" : "bg-good text-good-foreground"}`}>{x.cost ? <X className="size-3" strokeWidth={3.5} /> : <Check className="size-3" strokeWidth={3.5} />}</i>
                  )}
                </span>
              )}
              <span className={`max-w-full text-center text-badge ${x.picks.length ? "text-foreground" : "text-muted-foreground"}`}>
                {!x.picks.length ? "No pick" : pts ? (x.points != null ? signed(x.points) : "") : <FitName px={11}>{name(first!.id)}</FitName>}
              </span>
              {guessedAt(wg, you.playerId, x.episode) && <span className="-mt-1 text-detail font-normal normal-case not-italic tracking-normal text-muted-foreground">guess</span>}
              {/* A doubled night says so under its points, which are already doubled ("+6 ×2" read as 12: the check). */}
              {pts && x.times === 2 && x.picks.length > 0 && <span className="-mt-1 text-detail font-normal normal-case not-italic tracking-normal text-muted-foreground">doubled</span>}
            </button>
          );
        })}
      </div>
      {season.extras.length > 0 && (
        <ul data-your-extras className="mt-3.5 grid gap-1.5 border-t border-border pt-3">
          {season.extras.map((x, i) => (
            <li key={i} className={`text-row ${x.used ? "" : "text-muted-foreground"}`}>
              <b className={x.used ? "font-semibold" : "font-normal"}>{x.name}</b> <span className="text-muted-foreground">· {x.words}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Left on the bench (lane 2, l2-shape.md §B; the user, 2026-12-19: "Sometimes we want to know who we left on the bench, or what other
 *  players left on their bench"): everyone's season, the points their best lineup would have added (the top N by points of who started
 *  and who sat, N the starters; slots and a captain aside), most first. A row opens its episodes where the best differed: who sat
 *  and scored, and who started instead. Only the episodes the viewer has seen (wg is their copy). */
/** Your castaways' season once the game is over (lane 7 part 7 (2), l7-p7-page-shape.md): a row a castaway you held, most points for
 *  you first: how often you started them and the reason named most, who else had them where that's unusual, the points they scored
 *  while you started them; each opens their sheet at this game's split. */
function YourTeamSeason({ show, wg, gl, drill }: { show: ShowData; wg: GameView; gl: GlanceM; drill: { open: (d: Door) => void } }) {
  const you = gl.you?.playerId ?? "";
  const rows = teamSeasonOf(wg.table, you);
  if (!rows.length) return null;
  // Your predictions, apart, so the section adds up to your total (the check: the rows summed 48 of 60).
  const preds = predictionsOf(wg.table, you);
  const nameOf = (pid: string) => gl.field.find((x) => x.playerId === pid)?.first ?? "someone";
  // Best ball: the episodes they were among your best and scored (My team's own count).
  const counted = (id: string) => (wg.table.find((r) => r.playerId === you)?.weeks ?? []).filter((w) => w.started.some((s) => s.id === id && s.points !== 0)).length;
  return (
    <section data-team-season aria-label="Your team">
      <h2 className="mb-1.5 flex items-baseline justify-between gap-3 px-1">
        <span className="type-label text-muted-foreground">Your {wg.teams?.set ? show.words.people.toLowerCase() : "team"}</span>
        <span className="text-detail text-muted-foreground">{wg.page.facts.best != null ? "points that counted" : "points while you started them"}</span>
      </h2>
      <div className="rounded-[4px] bg-card">
        {rows.map((x) => {
          const c = wg.cast.find((k) => k.id === x.id);
          const name = firstName(c?.name) || "Someone";
          // Their finish beside the name (the check): the winner "Won", a finalist "Finished 2nd" in full colour, anyone voted out
          // before the end "Out Ep 9" and dimmed.
          const finalist = !!c?.left && !c?.won && c?.out === wg.through && c?.place != null;
          const end = c?.finish === "end";
          const gone = !!c?.left && !c?.won && !finalist && !end;
          const finish = c?.won ? "Won" : end ? "Finished the season" : finalist ? `Finished ${ord(c!.place!)}` : gone && c?.out ? `Out ${epName(show.words, c.out, "short")}` : null;
          // Counted against the episodes they were yours (Jelly, out Ep 10, read "Started 10 of 13").
          const best = wg.page.facts.best ?? null;
          const paid = wg.prices?.paid[x.id]?.price ?? null;
          const play = best != null ? `Counted ${counted(x.id)} of ${x.held}${paid != null ? ` · cost $${num(paid)}` : ""}` : !x.starts ? `On your bench all season${x.bench ? ` · ${plural(x.bench, "point")} there` : ""}` : `Started ${x.starts} of ${x.held}`;
          const why = x.why ? `${x.why.label}${x.why.times > 1 ? ` ×${x.why.times}` : ""}` : null;
          const others = othersWords(x.others, gl.field.length, nameOf);
          const line = [play, why, others].filter(Boolean).join(" · ");
          return (
            <button key={x.id} type="button" data-team-row={name} data-cast-name onClick={() => drill.open({ kind: "cast", id: x.id })} className="nd-press grid min-h-[56px] w-full grid-cols-[36px_minmax(0,1fr)_auto_16px] items-center gap-x-2.5 border-b border-border px-3 py-2 text-left last:border-b-0">
              <Face src={c?.photo ?? null} name={c?.name ?? name} className={`size-9 rounded-[3px] ${gone ? "opacity-55 grayscale" : ""}`} />
              <span className="min-w-0">
                <b className="block text-row">
                  {name}
                  {finish && <span className="ml-1.5 text-detail font-normal text-muted-foreground">{finish}</span>}
                </b>
                <small className="block text-detail leading-snug text-muted-foreground">{line}</small>
              </span>
              <b className={`type-num text-num ${x.points ? "" : "text-muted-foreground"}`}>{num(x.points)}</b>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </button>
          );
        })}
        {preds !== 0 && (
          <div data-team-row="predictions" className="grid min-h-[56px] grid-cols-[36px_minmax(0,1fr)_auto_16px] items-center gap-x-2.5 px-3 py-2">
            <span aria-hidden className="grid size-9 place-items-center rounded-[3px] bg-foreground/[0.08] text-muted-foreground">
              <Check className="size-4" />
            </span>
            <span className="min-w-0">
              <b className="block text-row">Your predictions</b>
              <small className="block text-detail leading-snug text-muted-foreground">Counted beside your lineup</small>
            </span>
            <b className="type-num text-num">{num(preds)}</b>
            <span />
          </div>
        )}
      </div>
    </section>
  );
}

function BenchSeason({ show, wg, gl }: { show: ShowData; wg: GameView; gl: GlanceM }) {
  const [open, setOpen] = useState<string | null>(null);
  const n = slotsOf(wg);
  const nameOf = (id: string) => firstName(wg.cast.find((c) => c.id === id)?.name);
  const rows = gl.field
    .map((x) => {
      const row = wg.table.find((r) => r.playerId === x.playerId);
      const b = row ? bestLineup(row, n) : null;
      const left = b ? Math.round((b.best - b.got) * 10) / 10 : 0;
      // Each episode the best differed: the bench's best who'd have started, for the starters they'd have replaced.
      const weeks = (row?.weeks ?? [])
        .map((w) => {
          const all = [...w.started.map((s) => ({ id: s.id, pts: s.points, on: true })), ...w.bench.map((s) => ({ id: s.id, pts: s.points, on: false }))].sort((a, c) => c.pts - a.pts || Number(c.on) - Number(a.on));
          const best = new Set(all.slice(0, n).map((q) => q.id));
          const sat = all.filter((q) => !q.on && best.has(q.id));
          const off = all.filter((q) => q.on && !best.has(q.id));
          const gain = sat.reduce((t, q) => t + q.pts, 0) - off.reduce((t, q) => t + q.pts, 0);
          return gain > 0 ? { episode: w.episode, sat, off, gain } : null;
        })
        .filter((w): w is NonNullable<typeof w> => !!w)
        .reverse();
      return { x, left, weeks };
    })
    .sort((a, b) => b.left - a.left || a.x.place - b.x.place);
  if (!rows.some((r) => r.weeks.length || r.left)) return null;
  return (
    <section data-bench-season aria-label="Left on the bench">
      <h2 className="type-label mb-1.5 px-1 text-muted-foreground">Left on the bench</h2>
      <div className="rounded-[4px] bg-card">
        {rows.map(({ x, left, weeks }) => {
          const isOpen = open === x.playerId;
          return (
            <div key={x.playerId} className={`border-b border-border last:border-b-0 ${x.you ? "shadow-[inset_0_2px_0_var(--foreground)]" : ""}`}>
              <button type="button" data-bench-row={x.you ? "you" : x.first} aria-expanded={weeks.length ? isOpen : undefined} disabled={!weeks.length} onClick={() => setOpen(isOpen ? null : x.playerId)} className="nd-press grid min-h-[52px] w-full grid-cols-[32px_minmax(0,1fr)_auto_16px] items-center gap-x-2.5 px-3 py-2 text-left">
                <PersonTile id={x.userId ?? x.playerId} name={x.name} size={32} you={x.you} bot={x.bot} />
                <span className="min-w-0">
                  <b className="block truncate text-row">{x.you ? "You" : x.first}</b>
                  <small className="block truncate text-detail text-muted-foreground">{left > 0 ? "Could have had more" : `Started ${x.you ? "your" : "their"} best every episode`}</small>
                </span>
                <b className={`type-num text-num ${left > 0 ? "" : "text-muted-foreground"}`}>{left > 0 ? signed(left) : "0"}</b>
                {weeks.length ? <ChevronRight className={`size-4 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none ${isOpen ? "rotate-90" : ""}`} aria-hidden /> : <span />}
              </button>
              {isOpen && (
                <ul data-bench-weeks className="grid gap-1 px-3 pb-3 pl-[54px] text-detail text-muted-foreground">
                  {weeks.map((w) => (
                    <li key={w.episode} className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0">
                        <b className="font-semibold text-foreground">{epTitle(show.words, w.episode, "short")}</b> · {w.sat.map((q) => `${nameOf(q.id)} ${signed(q.pts)}`).join(", ")} sat for {w.off.map((q) => `${nameOf(q.id)} ${q.pts ? signed(q.pts) : "0"}`).join(", ")}
                      </span>
                      <span className="type-num flex-none text-num-row text-foreground">{signed(w.gain)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** The ladder: rank, the person, their line (last episode's change and how they moved; a pool's last five and hearts; episodes won as
 *  pips), their total, and a bar on one scale with the last episode lit (no gap figure between rungs: the user, 2026-12-03, "too much information ... you
 *  could just do the math yourself"; yours is the line above); the spec's lines (the cut, the
 *  playoffs). Tap anyone for you and them. */
/** A friend's Nudge (BACKLOG 321; move-nudge.ts): whom you can nudge (someone whose move isn't in, by the app's own to-do; someone
 *  behind on results has catching up to do first), for anyone on the couch, playing or watching; the app's reminder with your name,
 *  once an episode, only they see it. `nudgeChip` is the quiet text action for a row. */
function useNudge(show: ShowData, wg: GameView) {
  const asks = !!show.couch && !show.readOnly && !wg.over;
  const can = useNudgeable(wg.leagueId, asks).data?.players ?? [];
  const [nudged, setNudged] = useState<Set<string>>(() => new Set());
  const nudgeable = (x: GPerson) => asks && !x.you && !x.bot && !x.out && can.some((c) => c.playerId === x.playerId);
  const sendNudge = async (x: GPerson) => {
    setNudged((s) => new Set(s).add(x.playerId));
    try {
      await nudges.send(wg.leagueId, x.playerId);
      toast(`Nudged ${x.first} · only ${x.first} sees it`);
    } catch (e) {
      const err = e as Error & { status?: number };
      // Their move came in, or you nudged them already: the chip stays done. Anything else, it's yours to try again.
      if (err.status !== 409)
        setNudged((s) => {
          const t = new Set(s);
          t.delete(x.playerId);
          return t;
        });
      toast.quiet(err.message);
    }
  };
  const nudgeChip = (x: GPerson) => {
    const done = nudged.has(x.playerId) || !!can.find((c) => c.playerId === x.playerId)?.nudged;
    const forEp = can.find((c) => c.playerId === x.playerId)?.episode ?? 0;
    return (
      <button
        type="button"
        data-nudge={x.first}
        disabled={done}
        onClick={() => void sendNudge(x)}
        aria-label={done ? `Nudged ${x.first}` : `Nudge ${x.first}: their ${epName(show.words, forEp, "short")} move isn't in`}
        // A quiet text action, never louder than the number beside it (games-shape §4, PFD 9): no ring, a 44px target.
        className="nd-press relative z-[2] inline-flex h-8 flex-none items-center gap-1 px-1 text-detail font-bold text-muted-foreground before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-['']"
      >
        {done ? <Check className="size-3.5 text-good" strokeWidth={3} aria-hidden /> : <BellRing className="size-3.5" aria-hidden />}
        {done ? "Nudged" : "Nudge"}
      </button>
    );
  };
  return { nudgeable, nudgeChip };
}

function Ladder({ show, wg, gl, drill, chartOnly = false }: LeagueProps & { gl: GlanceM; /** Couch teams: their cards are the rows, so only the season's graph (and an episode picked on it). */ chartOnly?: boolean }) {
  // Couch teams (lane 2 part 3's critique: "You" 1st and Riley 3rd on the same 28.5): the teams' rows above say the team's place, so
  // everyone's own ladder ranks by their own points.
  const own = wg.teams?.set && wg.teams.teams.length > 1;
  const rows = own
    ? [...gl.byPlace].sort((a, b) => b.value - a.value).map((x, _, all) => ({ ...x, place: all.findIndex((y) => y.value === x.value) + 1, tied: all.filter((y) => y.value === x.value).length > 1, was: null }))
    : gl.byPlace;
  // Everyone out (round e3p): the last to go won, so they sit above the Out line, undimmed; the rest go under it.
  const allOut = gl.design.value === "streak" && !!poolOf(wg, show) && rows.length > 0 && rows.every((x) => x.out);
  // A guillotine that's over (lane 8 part 4, A14): places for everyone and when each was cut, never a line of the already cut.
  const cutOver = !!wg.over && gl.design.goal === "line" && gl.design.value !== "streak";
  const stillIn = cutOver ? rows : allOut ? rows.filter((x) => x.place === 1) : rows.filter((x) => !x.out);
  const outs = cutOver ? [] : allOut ? rows.filter((x) => x.place !== 1) : rows.filter((x) => x.out);
  const faded = (x: GPerson) => x.out && !cutOver && !(allOut && x.place === 1);
  const cutWords = (x: GPerson) => (wg.season?.cutAt?.[x.playerId] ? `Cut after ${epName(show.words, wg.season.cutAt[x.playerId], "short")}` : "Cut");
  const cut = gl.lines.find((l) => l.kind === "cut");
  const po = gl.lines.find((l) => l.kind === "playoffs");
  const fin = gl.lines.find((l) => l.kind === "finish");
  const maxV = Math.max(...gl.field.map((x) => Math.abs(x.value)), 1);
  const top = fin?.at ?? maxV;
  // A total below zero (Lane B round 3's pass): the bars diverge from a zero mark, below it red to its left; nobody below, as before.
  const lo = fin ? 0 : Math.min(0, ...gl.field.map((x) => x.value));
  const hiV = Math.max(0, ...gl.field.map((x) => x.value));
  const span = lo < 0 ? hiV - lo || 1 : top;
  const zero = lo < 0 ? (-lo / span) * 100 : 0;
  const v = gl.design.value;
  // (A race's finish is its graph's top line and, once over, its track: no bars to it here too.)
  const bars = !(v === "record" || v === "weeks" || v === "streak" || fin || wg.season?.worth);
  const reached = fin ? reachedAt(wg) : {};
  // A survival pool (round e3p): ordered by standing, so each row shows what orders it: hearts while in, when they went out.
  const pool = v === "streak" ? poolOf(wg, show) : null;
  // A points race that's over: the gap in words on each row, no bar (the race graph above draws the season).
  const gapOn = !!wg.over && (bars || v === "worth") && !fin && lo >= 0 && gl.field.length > 1;
  // The race over the rows (lane 2, docs/design-round/l2-shape.md §A; the user, 2026-12-19: "in standing i feel a line graph might be
  // either a better representation or a good additional component"): everyone's running total (head to head's in wins), yours the
  // white line, from two episodes seen. The canonical race graph (src/new/sports/race-chart.tsx). The rows lose their bar (a bar from 0
  // made 22 and 21 the same length: PFD's R4) and gain their line's swatch; a row tapped lights its line. Not once it's over: the end
  // card above carries the season's race. A bank's race starts at its bank (`floor`).
  const look = useLook();
  const [lit, setLit] = useState<string | null>(null);
  const banked = typeof wg.page.facts.bank === "number";
  const firstEp = Math.max(1, wg.from ?? 1);
  // Head to head with its playoffs seeded: they order the ladder, and the record beside is the season's before them.
  const decided = v === "record" && !!wg.matchups?.playoffs?.seeds?.length;
  const race =
    // A market ranks by worth (lane 3 part 3, W18): its plays are points, so no points race over it (one number a fact; worth by
    // episode isn't in the read yet: BACKLOG 579).
    // Points that go below zero race too (lane 4, A20: W6's −3 and −6 had bars and no race), the floor at the lowest line.
    !wg.over && !pool && v !== "worth" && gl.field.length > 1 && (v === "record" || bars || fin)
      ? seasonRaceOf({
          // Head to head's wins are the record's: the regular season's (the cold read: 4–1–3 beside 6.5, the semifinal's win in it).
          episodes: Array.from({ length: Math.max(0, (decided ? Math.min(wg.through, wg.matchups!.playoffs!.from - 1) : wg.through) - firstEp + 1) }, (_, i) => firstEp + i),
          rows: wg.plays.rows as Parameters<typeof seasonRaceOf>[0]["rows"],
          table: wg.table.map((r) => ({ playerId: r.playerId, userId: r.userId ?? null, name: r.name })),
          cats: wg.categories ?? null,
          you: gl.you?.playerId ?? null,
        })
      : null;
  const cutAt = wg.season?.cutAt ?? null;
  if (race && cutAt)
    // Whoever's been cut stopped scoring there: their line stays level, at the total beside their name.
    race.race.lines = race.race.lines.map((l) => {
      const n = cutAt[wg.table.find((r) => (r.userId ?? r.playerId) === l.id)?.playerId ?? ""];
      return n == null ? l : { ...l, totals: l.totals.map((t, i) => (i && firstEp + i - 1 > n ? (l.totals[n - firstEp + 1] ?? t) : t)) };
    });
  if (race && chartOnly && wg.teams?.set)
    // Couch teams: each person's line is their team's, so the two of a team end on one label (their own totals are the cards above).
    race.race.lines = race.race.lines.map((l) => {
      const row = wg.table.find((r) => (r.userId ?? r.playerId) === l.id);
      const mates = wg.teams!.teams.find((t) => row && t.members.includes(row.playerId))?.members ?? [];
      const lines = race.race.lines.filter((m) => mates.includes(wg.table.find((r) => (r.userId ?? r.playerId) === m.id)?.playerId ?? ""));
      return { ...l, totals: l.totals.map((_, i) => Math.round((lines.reduce((n, m) => n + (race.race.lines.find((k) => k.id === m.id)?.totals[i] ?? 0), 0) / (wg.teams!.score === "mean" ? Math.max(1, lines.length) : 1)) * 10) / 10) };
    });
  if (race && banked && !race.h2h)
    // A bank's lines start at the bank: its table total less the plays' running total.
    race.race.lines = race.race.lines.map((l) => {
      const row = wg.table.find((r) => (r.userId ?? r.playerId) === l.id);
      const start = row ? row.total - (l.totals.at(-1) ?? 0) : 0;
      return { ...l, totals: l.totals.map((t) => t + start) };
    });
  const raceFloor = race && !race.h2h && banked ? Math.min(...race.race.lines.flatMap((l) => l.totals)) : race && !race.h2h && lo < 0 ? Math.min(0, ...race.race.lines.flatMap((l) => l.totals)) : 0;
  const toneOf = race ? raceTone(race.race, lit, (id) => look.colour(id)) : null;
  // An episode picked on the graph (scrub.tsx, lane 8 part 4): the rows are the standings then.
  const [at, setAt] = useState<number | null>(null);
  const stepName = (i: number) => epName(show.words, firstEp + i - 1, "short");
  // A friend's Nudge (BACKLOG 321): a pool's lives on Picks' next episode (lane 4, l4-shape.md A3), off its ladder.
  const { nudgeable: canNudge, nudgeChip } = useNudge(show, wg);
  if (chartOnly && !race) return null;
  const nudgeable = (x: GPerson) => wg.page.main !== "ladder" && canNudge(x);
  // Head to head once the playoffs are seeded (lane 7 part 11, l7-p11-end-shape.md A4): how far each seat went orders the ladder, so it
  // leads the row's second line and the record steps down beside it, its points for under it.
  const runOf = (x: GPerson) => (v === "record" ? playoffRun(wg.matchups?.playoffs, x.row.side?.id ?? x.playerId) : null);
  // Level with the next row, placed above it: what split them leads the row's second line (lane 7 part 19).
  const sub = (x: GPerson): ReactNode => {
    const s = own || runOf(x) ? null : x.row.split;
    const rest = facts(x);
    if (!s) return rest;
    return (
      <>
        <span data-split className="text-foreground">{aheadWords(s).replace(/^./, (c) => c.toUpperCase())}</span>
        {rest != null && <> · {rest}</>}
      </>
    );
  };
  const facts = (x: GPerson): ReactNode => {
    const run = runOf(x);
    // Who missed them sits under the line that says so; what split a level final is the end card's, just above (cut off here at 390).
    if (run) return run.how === "missed" && po ? null : <span data-ran className="font-semibold text-foreground">{runWords({ ...run, level: false })}</span>;
    const ps = pool?.by.get(x.playerId);
    // A pool with lives (lane 4, l4-shape.md A8): the latest thing that happened to the seat, in words ("Lost a life Ep 5 · mulligan used
    // Ep 2", "Bought back in Ep 5 · −2 points"); the hearts beside say how many; points only to split a tie.
    if (ps) {
      const ks = wg.table.find((r) => r.playerId === x.playerId)?.picks ?? [];
      const last = (f: (k: (typeof ks)[number]) => boolean) => [...ks].reverse().find(f) ?? null;
      const ep = (n: number) => epName(show.words, n, "short");
      const lost = last((k) => !!k.lifeLost && typeof k.boughtBack !== "number");
      const bought = last((k) => typeof k.boughtBack === "number");
      const mull = last((k) => !!k.forgiven);
      const run = ps.out == null && ps.streak ? ps.streak : 0;
      // Out: the chip beside says when, once (lane 7 part 8: "Out Ep 13 · 19 points" beside "OUT EP 13"); the line keeps the tie-break.
      if (ps.out != null) return x.tied ? `${plural(ps.points, "point")}, the tie-break` : null;
      const said =
        bought && (!lost || bought.episode >= lost.episode)
            ? `Bought back in ${ep(bought.episode)} · −${plural(bought.boughtBack ?? 0, "point")}`
            : lost
              ? [`Lost a life ${ep(lost.episode)}`, mull ? `mulligan ${ep(mull.episode)}` : null].filter(Boolean).join(" · ")
              : mull
                ? `Mulligan used ${ep(mull.episode)}`
                : run
                  ? `${run} right in a row`
                  : "No misses yet";
      return [said, x.tied ? plural(ps.points, "point") : null].filter(Boolean).join(" · ");
    }
    if (v === "streak" || gl.design.goal === "alive") {
      // Only what the number can't say: a run that's ended, or one under way below the best (piece 6: the grid under the ladder
      // shows every pick, so no ticks here twice).
      const seen = x.picks.filter((k) => k.correct !== null);
      let run = 0;
      for (let i = seen.length - 1; i >= 0 && seen[i].correct; i--) run++;
      const ended = seen.at(-1)?.correct === false ? seen.at(-1)!.episode : null;
      // The best run's span (A7: "Best 4 · Ep 1 to 4 · ended Ep 5"): the longest unbroken run of right nights, its first and last.
      let best: { n: number; from: number; to: number } | null = null;
      for (let i = 0, n = 0; i < seen.length; i++) {
        n = seen[i].correct ? n + 1 : 0;
        if (n && (!best || n >= best.n)) best = { n, from: seen[i - n + 1].episode, to: seen[i].episode };
      }
      const ep = (n: number) => epName(show.words, n, "short");
      const span = best && best.n > 1 ? `${ep(best.from)} to ${best.to}` : best ? ep(best.from) : "";
      const line =
        v === "streak"
          ? ended != null && x.value > 0
            ? // Once over, the best run alone: "ended Ep 13" was the last run's end beside the best's span (the cold read).
              [`Best ${x.value}`, span, wg.over ? null : `ended ${ep(ended)}`].filter(Boolean).join(" · ")
            : run > 0 && run < x.value
              ? `Now ${run} in a row · best ${x.value}${span ? `, ${span}` : ""}`
              : run > 0
                ? wg.over
                  ? `${run} in a row, to the end`
                  : `${run} in a row now`
                : null
          : null;
      if (!line && x.lives == null) return null;
      return (
        <span className="mt-0.5 inline-flex items-center gap-2 text-detail text-muted-foreground">
          {line}
          {x.lives != null && <Hearts left={x.lives} of={wg.page.facts.lives ?? x.lives} size={11} />}
        </span>
      );
    }
    // Who won which is the cells above; here what splits a level count.
    if (v === "weeks") return `${plural(x.total, "point")} in all`;
    if (fin && wg.over) return reached[x.playerId] ? `Got there in ${epName(show.words, reached[x.playerId], "short")}` : `${num(Math.round((fin.at! - x.value) * 10) / 10)} short`;
    if (cutOver) return x.out ? cutWords(x) : "Never cut";
    if (x.out) return cutWords(x);
    const bits: ReactNode[] = [];
    if (fin) bits.push(`${num(Math.round((fin.at! - x.value) * 10) / 10)} to go`);
    // Round e3f: still to play at their own pace: their total can still move (its squares are dashed on the grid).
    const left = wg.table.find((r) => r.playerId === x.playerId)?.toPlay?.length ?? 0;
    if (left && !x.you) bits.push(<span key="left" data-to-play={left} className="text-foreground">{left} to play</span>);
    // Once it's over, the gap to the winner in words first (BACKLOG 576 (u): bars from 0 made 62 and 60 look the same, and the check's
    // cold read took a mark on a shortened track for a slider that stretched the gaps), then the finale's points ("0 Ep 13" said
    // nothing; "No points" read as nobody scoring when the night netted 0): "2 behind · +0 in the finale · ▲1" (the unit is the row's
    // total beside it; "points behind" cut the move off at 390).
    const W = v === "worth" ? (wg.season?.worth?.seats[x.playerId] ?? null) : null;
    if (W && !wg.over) {
      const d = Math.round(((W.at(-1) ?? 0) - (W.at(-2) ?? wg.prices?.budget ?? 0)) * 10) / 10;
      bits.push(`${d > 0 ? `up $${num(d)}` : d < 0 ? `down $${num(-d)}` : "no change"} in ${epName(show.words, gl.through, "short")}`);
      return bits.flatMap((b, i) => (i ? [" · ", b] : [b]));
    }
    if (gapOn && x.value < hiV) bits.push(`${v === "worth" ? "$" : ""}${banked ? whole(hiV - x.value) : num(hiV - x.value)} behind`);
    // (A game that ended before the season did, a stage among them, names its last episode: "+4 in Ep 4", never "in the finale".)
    const lastEp = wg.to ?? gl.through;
    if (seasonCallsGame(wg)) return bits.length ? bits.flatMap((b, i) => (i ? [" · ", b] : [b])) : null;
    if (x.week != null && v !== "record" && v !== "worth") bits.push(wg.over ? `${x.week ? signed(banked ? Math.round(x.week) : x.week) : "+0"} ${lastEp >= episodesOf(show) ? "in the finale" : `in ${epName(show.words, lastEp, "short")}`}` : `${x.week ? signed(banked ? Math.round(x.week) : x.week) : "+0"} ${epName(show.words, gl.through, "short")}`);
    // The points in its matchups, which split a level record (never the whole season's: a night sat out isn't in them).
    if (v === "record") bits.push(`${plural(x.record?.for ?? x.total, "point")} for`);
    const mv = x.was != null ? x.was - x.place : 0;
    // In words, never a glyph (lane 4, A20: "−3 Ep 5 · down 1").
    if (mv) bits.push(<span key="mv" className={`whitespace-nowrap ${mv > 0 ? "text-good" : "text-muted-foreground"}`}>{mv > 0 ? `up ${mv}` : `down ${-mv}`}</span>);
    return bits.flatMap((b, i) => (i ? [" · ", b] : [b]));
  };
  const unit = gl.unit;
  const rung = (x: GPerson) => {
    const w = bars && !race ? Math.max(0, (x.value / span) * 100) : null;
    const lineId = x.userId ?? x.playerId;
    const isLit = !!race && lit === lineId;
    const lw = x.week != null && x.week > 0 && w != null ? Math.min(w, (x.week / span) * 100) : 0;
    const nw = w != null && lo < 0 && x.value < 0 ? (-x.value / span) * 100 : 0;
    const chip = nudgeable(x) ? nudgeChip(x) : null;
    const inner = (
      <>
        <span className={`type-num text-center text-num ${x.you ? "text-foreground" : "text-muted-foreground"}`}>{x.out && !pool && !cutOver ? "–" : x.place}</span>
        {race && !x.you ? (
          // With the race above, the row lights its line and the face opens you and them (a 44px target round the 34px face).
          <button type="button" data-rung-face={x.first} aria-label={`You and ${x.first}`} onClick={() => drill.open({ kind: "you-them", playerId: x.playerId })} className="nd-press relative z-[2] rounded-[3px] before:absolute before:-inset-[5px] before:content-['']">
            {/* Lit, its face is ringed in its line's colour (the sports lane's settled fix: no swatch beside the total). */}
            <span className="block rounded-[3px]" style={isLit && toneOf ? { outline: `2px solid ${toneOf(lineId).stroke}`, outlineOffset: 1 } : undefined}>
              <PersonTile id={x.userId ?? x.playerId} name={x.name} size={34} out={faded(x)} bot={x.bot} />
            </span>
          </button>
        ) : (
          <PersonTile id={x.userId ?? x.playerId} name={x.name} size={34} you={x.you} out={faded(x)} bot={x.bot} />
        )}
        <span className="flex min-w-0 items-center justify-between gap-2">
          <span className="min-w-0">
            <b className="block truncate text-body">
              {x.you ? "You" : x.first}
              {cut && cut.after == null && cut.going?.includes(x.playerId) && <small data-at-risk className="ml-2 text-detail font-semibold text-live">At risk</small>}
            </b>
            <small data-best={pool?.by.get(x.playerId)?.best} className="block text-detail text-muted-foreground">{sub(x)}</small>
          </span>
          {chip}
        </span>
        <span className="text-right">
          {pool && pool.by.get(x.playerId) ? (
            pool.by.get(x.playerId)!.out != null ? (
              <b data-out-at={pool.by.get(x.playerId)!.out} className="type-caption inline-block rounded-[3px] bg-secondary px-1.5 py-1 text-detail tracking-[0.04em] text-muted-foreground">
                {standingWords(pool.by.get(x.playerId)!)}
              </b>
            ) : (
              <Tally items={poolTally(pool.by.get(x.playerId)!, pool.livesOf).filter((it) => it.kind === "lives")} size="md" />
            )
          ) : (
            // No swatch beside the total (the sports lane's settled fix, decisions.md "Lane 6 (sports), part 10": it read as a minus).
            <span className="inline-flex items-center gap-2">
              {decided ? (
                <span data-record-under className="block text-muted-foreground">
                  <b className="block text-detail font-semibold text-foreground">{recordWords(x.record)}</b>
                  <small className="mt-0.5 block text-detail">{plural(x.record?.for ?? x.total, "point")} for</small>
                </span>
              ) : (
                <b className={v === "record" ? "block text-detail font-semibold" : "type-num block text-num leading-none"}>{v === "record" ? recordWords(x.record) : v === "worth" ? `$${num(x.value)}` : banked ? whole(x.value) : num(x.value)}</b>
              )}
            </span>
          )}
        </span>
        {w != null && lo < 0 ? (
          <span aria-hidden data-ladder-zero className="relative col-[3/5] mt-1 flex h-[5px] bg-border">
            <i className="block h-full" style={{ width: `${zero - nw}%` }} />
            {nw ? (
              <i data-below-zero className="block h-full bg-live" style={{ width: `${nw}%` }} />
            ) : (
              <>
                <i className="block h-full bg-edge" style={{ width: `${w - lw}%` }} />
                <i className={`block h-full ${x.you ? "bg-foreground" : "bg-muted-foreground"}`} style={{ width: `${lw}%` }} />
              </>
            )}
            <i className="absolute -bottom-1 -top-1 w-0.5 bg-muted-foreground" style={{ left: `calc(${zero}% - 1px)` }} />
          </span>
        ) : (
          w != null &&
          (gapOn ? null : (
            <span aria-hidden className="col-[3/5] mt-1 flex h-[5px] overflow-hidden rounded-[3px] bg-border">
              <i className="block h-full bg-edge" style={{ width: `${w - lw}%` }} />
              <i className={`block h-full ${x.you ? "bg-foreground" : "bg-muted-foreground"}`} style={{ width: `${lw}%` }} />
            </span>
          ))
        )}
      </>
    );
    const cls = `relative grid w-full grid-cols-[26px_34px_minmax(0,1fr)_auto] items-center gap-x-2.5 px-3 py-[7px] text-left ${x.you ? "shadow-[inset_0_2px_0_var(--foreground)] bg-[linear-gradient(90deg,color-mix(in_srgb,var(--foreground)_12%,transparent),transparent_70%)]" : isLit ? "bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)]" : ""} ${faded(x) ? "text-muted-foreground [&>*:nth-child(2)]:opacity-55" : ""}`;
    if (race && !x.you)
      return (
        <div key={x.playerId} data-rung={x.first} data-lit={isLit || undefined} className={cls}>
          {inner}
          <button type="button" aria-pressed={isLit} aria-label={`${x.first}'s line on the graph`} onClick={() => setLit(isLit ? null : lineId)} className="absolute inset-0 z-[1]" />
          {isLit && (
            <button type="button" data-rung-compare onClick={() => drill.open({ kind: "you-them", playerId: x.playerId })} className="nd-press relative z-[2] col-[3/5] -mb-1 flex h-9 items-center gap-1 text-[13.5px] font-semibold text-foreground">
              You and {x.first}
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </button>
          )}
        </div>
      );
    return x.you ? (
      <div key={x.playerId} data-rung="you" className={cls}>
        {inner}
      </div>
    ) : chip ? (
      // The Nudge can't sit inside the row's button: the row opens you and them from a button stretched under the chip.
      <div key={x.playerId} data-rung={x.first} className={cls}>
        {inner}
        <button type="button" aria-label={`You and ${x.first}`} onClick={() => drill.open({ kind: "you-them", playerId: x.playerId })} className="absolute inset-0 z-[1]" />
      </div>
    ) : (
      <button key={x.playerId} type="button" data-rung={x.first} onClick={() => drill.open({ kind: "you-them", playerId: x.playerId })} className={`nd-press ${cls}`}>
        {inner}
      </button>
    );
  };
  const out: ReactNode[] = [];
  // Once it's over nobody is still in: the one left is the last one standing (the catalog's still-in, marked at the end).
  if (pool && outs.length && stillIn.length) out.push(<Line key="in" label={allOut ? "Went out last · won" : wg.over && stillIn.length === 1 ? "Last one standing" : "Still in"} quiet />);
  stillIn.forEach((x, i) => {
    out.push(rung(x));
    if (po?.after && i === po.after - 1) out.push(<Line key="po" label={po.label} quiet />);
    // (Only where the ones going are the bottom of the table: it's in the season's points, the cut in the ones since the last one.)
    if (cut?.after != null && i === cut.after - 1) out.push(<Line key="cut" label={`${cut.label} · the lowest goes`} />);
  });
  if (outs.length) {
    out.push(<Line key="outs" label={pool ? "Out" : gl.design.goal === "alive" ? "Out of lives" : "Already cut"} quiet />);
    outs.forEach((x) => out.push(rung(x)));
  }
  return (
    <section data-ladder className="rounded-[4px] bg-card py-0.5" aria-label={`Standings, in ${unit}`} style={race ? ({ "--race-ground": "var(--card)" } as CSSProperties) : undefined}>
      {race && (
        <div className="px-3.5 pb-2" data-standings-race>
          <RaceChart
            race={race.race}
            caption={race.measure === "wins" ? `Wins after each episode${wg.table.some((r) => r.record?.ties) ? " · a tie counts half" : ""}` : race.measure === "categories" || race.measure === "roto" || race.measure === "weeks" ? `${raceWords(race.measure, "episode", false).unit} after each episode` : banked ? "Bank after each episode" : gl.design.value === "calls" ? "Right calls after each episode" : gl.design.value === "lines" ? "Lines after each episode" : chartOnly ? `Team ${wg.teams?.score === "mean" ? "average" : "total"} after each episode` : "Points after each episode"}
            unit={race.measure !== "points" ? raceWords(race.measure, "episode", false).unit : banked ? "Bank" : gl.design.value === "calls" ? "Right calls" : gl.design.value === "lines" ? "Lines" : "Points"}
            top={fin?.at ?? race.top}
            finish={fin ? "to win" : null}
            floor={raceFloor}
            xLabels={race.labels.map((l, i) => (l ? epName(show.words, firstEp + i, "short") : null))}
            lit={lit}
            onLit={setLit}
            at={at}
            onAt={setAt}
            aside={<ScrubStep at={at} n={race.race.steps.length} name={stepName} onAt={setAt} />}
          />
        </div>
      )}
      {race && at != null ? <ThenRows race={race.race} at={at} name={stepName(at)} gl={gl} say={(n) => (banked ? whole(n) : num(n))} onNow={() => setAt(null)} /> : chartOnly ? null : (
      <>
      {/* The number a streak's ladder ranks by, named once over its column (piece 6). */}
      {v === "streak" && !pool && <p className="type-caption px-3.5 pt-2 text-right text-[11.5px] tracking-[0.05em] text-muted-foreground">Best streak</p>}
      {/* Head to head's number (lane 2, l2-shape.md A4): its order named once over the column, so "2–0–2" never needs a legend. */}
      {/* Its rule said once (lane 7 part 7 (2), part 4's leftover): 2–1–6 over 3–2–4 is the rule, not an error. */}
      {v === "record" && (
        <p className="px-3.5 pt-2 text-right text-muted-foreground">
          <span className="type-label">Won · lost · tied</span>
          <span className="text-detail">{decided ? " · before the playoffs" : " · a tie is half a win"}</span>
        </p>
      )}
      {out}
      </>
      )}
    </section>
  );
}

function Line({ label, quiet = false }: { label: string; quiet?: boolean }) {
  return (
    <div data-ladder-line={label} className={`mx-3 my-0.5 flex h-[22px] items-center gap-2 text-[11.5px] font-extrabold uppercase tracking-[0.05em] before:flex-1 after:flex-1 ${quiet ? "text-muted-foreground before:border-t-2 before:border-edge after:border-t-2 after:border-edge" : "text-live before:border-t-2 before:border-dashed before:border-live after:border-t-2 after:border-dashed after:border-live"}`}>
      {label}
    </div>
  );
}

// ---------- Castaways: the stats table ----------

function CastawaysTab({ show, wg, m, drill }: LeagueProps & { gl: GlanceM }) {
  const teams = wg.table.some((r) => r.team.length > 0);
  const exclusive = m.chips.some((c) => /one owner/i.test(c));
  return (
    <div data-castaways>
      <StatTable
        seasonId={show.header?.seasonId ?? ""}
        couchId={show.couch?.id ?? null}
        game={wg}
        // Once it's over, everyone first ("Still in" was the winner alone: lane 7 part 7 (2)); nobody's free to pick any more.
        who={wg.over ? [{ id: "all", label: "Everyone" }, { id: "in", label: "Still in" }] : exclusive ? [{ id: "in", label: "Still in" }, { id: "free", label: "Free" }, { id: "all", label: "Everyone" }] : [{ id: "in", label: "Still in" }, { id: "all", label: "Everyone" }]}
        plates={teams}
        exclusive={exclusive}
        wide={teams}
        surface="page"
        latest={show.latestAired ?? null}
        onOpen={(id, name) => (id ? drill.open({ kind: "cast", id }) : drill.open({ kind: "cast", name }))}
      />
      {wg.page.places.includes("move:waivers") && !wg.asYouGo && (
        <NavLink href={paths.showPage(show.header?.seasonId ?? "", "waivers")} className="mt-3 flex min-h-11 items-center gap-0.5 text-body-small font-bold">
          Waivers
          <ChevronRight className="size-4" aria-hidden />
        </NavLink>
      )}
    </div>
  );
}

/** Whether a seat in this game is a computer player (its table row says so). */
const isBotSeatId = (g: GameView, playerId: string) => !!g.table.find((r) => r.playerId === playerId)?.bot;

/** A staked answer arrives as { stake, answer }: the answer itself, and the stake (null when unstaked). */
const answerOf = (a: unknown): unknown => (a && typeof a === "object" && "answer" in (a as object) ? (a as { answer: unknown }).answer : a);
const stakeOf = (a: unknown): number | null => (a && typeof a === "object" && "stake" in (a as object) && typeof (a as { stake: unknown }).stake === "number" ? (a as { stake: number }).stake : null);
