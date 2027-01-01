"use client";

import { SendGame } from "../couch/ready/send-it";
import { calledOf } from "@/lib/game/cast-name.js";
import { useNow } from "../sports/scores";
import { draftRoom, goToMove, madeLabel, movedIn, moveLabel, moveWordOf, PaceAsk, paceRevealOf, usePaceReveal } from "./pace-plate";
import { playsNextLine, RevealAsk } from "./reveal-ask";
import { useRevealAsk } from "./reveal";
import { epName, inShowWords, epTitle } from "@/lib/game/show-words";
import { firstName, num, plural } from "@/lib/game/glance";
import { missedMove } from "@/lib/game/due-words.js";
/** "Ep 5's", "Bills at Chiefs'": a name ending in s takes the apostrophe alone (lane 6 part 26: "Chiefs's"). */
const possessive = (name: string) => (/s$/.test(name) ? `${name}'` : `${name}'s`);
import { useGameArt } from "./game-art";
import { RuleText, sportLine } from "./rule-text";
import { sportIntro } from "./sport-line";
import { useWithRoles } from "../sports/faces";
import { CallPage } from "../sports/call-page";
import { CategoriesCard } from "../sports/categories";
import { HeldSheet } from "../sports/held-sheet";
import { SquaresBoard, SquaresPlate, squaresRule } from "../sports/squares";
import { builtName, sportsTitle } from "@/lib/sports/game-title";
import { ASK_ID } from "@/lib/sports/game-asks";
import { turnIn } from "@/lib/sports/play-name";
import { PickStatsOf, SportGameCard, SportHowItPlays, SportPicks, sportOneQuestion, useBehindIn, useOneGameOpen, type PickStats } from "../sports/sport-game-page";
import { BracketCard } from "../sports/bracket";
import { bracketPlate, tallyOf } from "@/lib/sports/bracket-words";
import { SlatePage, slateQuestion } from "../sports/slate";
import { OnThisGame, PickemWeek, useOnGame } from "../sports/on-this-game";
import { SeasonRace } from "../sports/season-race";
import { raceStep } from "@/lib/sports/race";
import { useRegisterWeekShow } from "../sports/week-show";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, ChartColumn, ChevronRight, ListOrdered, LogOut, SlidersHorizontal, UserPlus } from "lucide-react";
import { lockOf, lockTime } from "../clock";
import { JoinStart } from "../couch/join-game";
import { setCouch, useHome, couches, useAfterCouch, useAfterReveal, useEpisodeGames, useGameQuestions, useLeagueRoles, useLeagueTwist, useSeasonDraft, useSeasonGame, useSeasonWaivers, useCouchGames, useLeaguesNow, type GameView } from "../data";
import { Sheet } from "../ui/sheet";
import { useNav } from "../nav";
import { paths } from "../routes";
import { isTabOf, useShow, type ShowData } from "./use-show";
import { colourOf } from "../tune-in";
import { ActionRow, Rows, ValueRow } from "../settings/rows";
import { OptionsSheet } from "../ui/options";
import { Btn, EmptyState, Row } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { ordinal } from "../games";
import { toast } from "../ui/toast";
import { has } from "@/lib/game/game-page/compile";
import { pageModel } from "@/lib/game/game-page/model";
import { MovesSheet } from "./dock";
import { MovesRun, usePageRun } from "./moves-run";
import { PickHost, ReplacementsPage } from "./replace/host";
import { RemindSheet } from "./remind";
import { faceIn, openMoves } from "./moves";
import { DrillSheets, totalWords, useDrill } from "./game-sheets";
import { GameTitleCard } from "./game-title";
import { timesSay } from "../ui/captain";
import { kickerOf } from "../ui/title-card";
import { playsWaivers } from "./waivers";
import { yourMove } from "./your-move";
import { lineupChangeable, waiverLine, WeekBlock, WeekGames, YourTeam } from "./game-week";
import { oneGameFinal } from "@/lib/sports/game-glance";
import { sportOf } from "@/lib/sports";
import { TeamSport } from "@/lib/sports/sport";
import { kindOf, nameAlone } from "@/lib/game/spans";
import { OneMatchup, oneMatchupAsks } from "../sports/one-matchup";
import { oneGame, thisWeek, weekShowOf } from "./this-week";
import { AgainRow, finalLine } from "./whats-on";
import { useLeave } from "../manage/leave";
import { GameSettingsPage, useGameSettingsPage } from "../manage/settings-page";
import { BallotGame } from "./ballot/page";
import { isBallotGame } from "./ballot/open";
import { toHere } from "./ballot/place";
import { LeaguePage } from "./league-page";
import { HowItWorksPage } from "./how-it-works";
import { ScoringPage, hasScoring, useScoringPage } from "./scoring-page";
import { LookProvider, usePeopleLook } from "./people-look";
import { Backdrop, Logos, StagesDone, Notes, Strip, OptionalLine, Stages, InPlaceQuestions, TwistChooser, SlotPicker, Label, SeasonGrid, AgainstTheBot, YouSection, TopBar } from "./game-page-parts";

// A game's own page (docs/PLAN-start-a-game-gpt.md U1; the direction contract .impeccable/surfaces/src-new-show-game-page-tsx.md,
// "The broadcast segment"): any game, generated from its spec, runs like a segment of the show. A title card (the game's name in
// 64px caps over the show's art, a plate on the show's colour with when it airs), the alert strip (your move: the screen's one
// yellow), one big graphic (where you stand, at full size, in the game's own terms), the move made in place when it is the main
// block (a game of questions: the sixteen controls, answer-controls.tsx, with a named white confirm), the couch as stacked lower
// thirds then standings rows, Previously on as the reveal's stacked plates, and How it plays. What goes where is the spec's
// (src/lib/game/game-page: the grammar, the compiler, the model); this file only draws it. The quick actions stay plain and stay
// where they are: Tonight's card, the dock and the Your moves sheet. Signature motion: on open the title plate slides in on its
// tag; after a reveal the couch's plates restack in their new order. Transform and opacity only; none under reduced motion.

export function GamePageScreen({ seasonId, leagueId }: { seasonId: string; leagueId: string }) {
  const show = useShow(seasonId);
  const nav = useNav();
  // A sport's game, with nothing behind it: the league's Games tab, never the team season it's filed under (decisions.md 2026-11-30).
  const sportLeague = show.header?.sportsLeague ?? null;
  const back = () => nav.back(sportLeague ? paths.league(sportLeague, "games") : paths.show(seasonId, "games"), isTabOf(seasonId));
  // B3: a finished game isn't in the running read; its page reads it by itself.
  const inPlay = show.play?.find((x) => x.leagueId === leagueId) ?? null;
  const one = useSeasonGame(seasonId, show.couch?.id ?? null, leagueId, !!show.play && !inPlay && !show.readOnly);
  // Lane 6 part 32: a game shown over as you've seen it (Show the score at its final) leaves the running read for its own; until that
  // read is in, the page it was stays drawn, never a blank page between the tap and the result (lifted in place, as Squares' is).
  const fresh = inPlay ?? one.data?.games[0] ?? null;
  const [kept, setKept] = useState(fresh);
  if (fresh && fresh !== kept) setKept(fresh);
  const bridging = !fresh && one.isLoading && kept?.leagueId === leagueId;
  const g = useWithRoles(fresh ?? (bridging ? kept : null), seasonId, show.header?.show.kind === "sport");
  // A call (BACKLOG 308) is a moment of a game's watch along, not a season's game: its page is the call (sports/call-page.tsx).
  const couchCalls = useCouchGames(show.couch?.id ?? null, !!show.couch && show.header?.show.kind === "sport", { calls: true });
  // A sport's game's questions beside its game's read (the body reads them from the cache): a Call it's forward to the matchup
  // waits on them (release 1.1, the NBA live test: a skeleton for seconds).
  useGameQuestions(seasonId, leagueId, null, !!sportLeague);
  const asCall = (couchCalls.data?.games ?? []).find((x) => x.leagueId === leagueId && x.call !== undefined) ?? null;
  // BACKLOG 320: a game on another of your couches, opened by its own link (a reminder, a push) while another couch is picked: open it
  // on its couch, said once, never "This game isn't one of yours here".
  const home = useHome();
  const settled = !!show.play && !inPlay && !one.isLoading && !one.data?.games[0];
  const elsewhere = settled && !show.readOnly ? (home.data?.couches.find((c) => c.id !== show.couch?.id && c.games.some((x) => x.leagueId === leagueId)) ?? null) : null;
  useEffect(() => {
    if (!elsewhere) return;
    setCouch(elsewhere.id);
    toast(`Opened on ${elsewhere.name}, the couch it's played on`);
  }, [elsewhere]);
  // (The first game of somebody on no couch is on one of their own, made with it: Home's asked again as it's started, and says so.)
  if (elsewhere || (settled && !show.couch && home.isFetching)) return <Loading onBack={back} />;
  if (asCall) return <CallPage c={asCall} couchId={show.couch?.id ?? null} onBack={() => nav.back(paths.home)} />;
  // Until the show's header is in (a read of its own), Loading: it says whether this is a show's game (the league page) or a sport's
  // (today's page), and a sports game opened from a link would otherwise draw the league page first (show-games-build.md).
  if (!show.play || !show.header || (!inPlay && !show.readOnly && ((one.isLoading && !bridging) || couchCalls.isLoading))) return <Loading onBack={back} />;
  if (!g)
    return (
      <>
        <TopBar onBack={back} show={show.header?.show.name ?? ""} />
        <EmptyState title="This game isn't one of yours here" line="It may have ended, or you're not in it. Its couch's games are on the Games tab." />
      </>
    );
  return <GamePageBody show={show} g={g} onBack={back} />;
}

/** A page that is a game's matchup screen now: once the game it's on is read, the screen takes its place in history. */
function ToMatchup({ seasonId, episode, league, onBack }: { seasonId: string; episode: number | null; league: string; onBack: () => void }) {
  const ev = useEpisodeGames(seasonId, episode).data?.games.find((x) => x.league === league) ?? null;
  const router = useRouter();
  useEffect(() => {
    if (ev) router.replace(paths.matchup(league, ev.event));
  }, [ev, league, router]);
  return <Loading onBack={onBack} />;
}

function Loading({ onBack }: { onBack: () => void }) {
  return (
    <div aria-busy>
      <TopBar onBack={onBack} show="" />
      <div className="mx-4 mt-16 h-14 w-3/4 animate-pulse rounded-[3px] bg-card" />
      <div className="mx-4 mt-6 h-[52px] w-[276px] animate-pulse rounded-[3px] bg-card" />
      <div className="mx-4 mt-8 h-[60px] animate-pulse rounded-[3px] bg-card" />
      <div className="mx-4 mt-8 h-40 animate-pulse rounded-[3px] bg-card" />
    </div>
  );
}


/** A sport's game on a season of one game is one game's, whatever its span was stored as: made from the matchup's own page it has no last
 *  game named ("their games, to the end"), and its page said "Before each of their games", "Your season" and "Game 1" (BACKLOG 703). */
const oneSpan = (g: GameView, sport: boolean): GameView => (sport && g.from !== null && g.to === null && g.last === g.from ? { ...g, to: g.from } : g);

function GamePageBody({ show, g: asStored, onBack }: { show: ShowData; g: GameView; onBack: () => void }) {
  const g = useMemo(() => oneSpan(asStored, !!show.header?.sportsLeague), [asStored, show.header?.sportsLeague]);
  usePageRun(show, g);
  const seasonId = show.header?.seasonId ?? g.leagueId;
  const couchId = show.couch?.id ?? null;
  // Theirs, and on none of their couches (docs/PLAN-ways-in.md): it isn't theirs to send on, and leaving it asks no couch.
  const guest = !!show.games.find((x) => x.leagueId === g.leagueId)?.guest;
  const nav = useNav();
  const settingsPage = useGameSettingsPage();
  const scoring = useScoringPage();
  // Your move in this game, as the Games tab's card says it (the draft and the mid-season draft included).
  const draftsIn = (x: GameView) => (x.gameType === "classic-draft" || x.gameType === "active-roster") && !!x.you && (x.you.team.length === 0 || x.from === null || x.through < x.from);
  // A game in stages drafts in its stages: the page leads with the stage being played now, so its draft is read too (a draft that
  // waits for whoever runs the game says so here as on the strip: docs/design-round/draft-start-spec.md).
  const drafting = draftsIn(g) || (show.play ?? []).some((x) => x.stageOf === g.leagueId && draftsIn(x));
  const drafts = useSeasonDraft(seasonId, couchId, { enabled: !!show.header && drafting }).data?.games;
  const waivers = useSeasonWaivers(seasonId, couchId, !!show.header && playsWaivers(show)).data?.games;
  // A time as far off as it is: "Wed 8:00 PM" within the week, the date too past it (clock.ts lockTime).
  const when = (iso: string) => lockTime(Date.parse(iso));
  const moveOf = (x: GameView) => yourMove(x, { seasonId, episode: show.words.episode, names: show.words.names, sport: show.header?.sportsLeague ?? null, when, draft: x.leagueId === g.leagueId || x.stageOf === g.leagueId ? drafts?.find((d) => d.leagueId === x.leagueId) : undefined, waivers: waivers?.find((w) => w.leagueId === x.leagueId) });
  const move = moveOf(g);
  // Secret roles and the top scorer's twist live on the server (their own routes): read only on a game that has them.
  const roles = useLeagueRoles(g.leagueId, has(g.page, "badge", "role")).data ?? null;
  const twist = useLeagueTwist(g.leagueId, has(g.page, "move", "twist")).data ?? null;
  // A game in stages: each stage is a game of its own on the show, under this one.
  const stageGames = (show.play ?? []).filter((x) => x.stageOf === g.leagueId).map((x) => ({ leagueId: x.leagueId, name: x.name, over: x.over, airsAt: x.lineup?.airsAt ?? x.pick?.airsAt ?? null }));
  const ctxOf = (x: GameView, mv: ReturnType<typeof yourMove>) => ({
    show: show.header?.show.name ?? "",
    words: show.words,
    sport: show.header?.sportsLeague ?? null,
    next: show.upNext ? { number: show.upNext.number, airsAt: show.upNext.airAt && new Date(lockOf(show.upNext)!).toISOString() } : null,
    when,
    move: mv ? { kind: mv.kind, title: mv.title, line: mv.line, due: mv.due, go: mv.go } : null,
    line: inShowWords(x.short, show.words),
    seen: show.seenThrough,
    roles: roles ? { name: roles.roles.name, count: roles.roles.count, dealt: roles.dealt, mine: roles.mine, revealed: roles.revealed } : null,
    twist: twist ? { who: twist.twist.who, by: twist.twist.by, options: twist.twist.of, next: twist.next, played: twist.played } : null,
    stageGames: x.leagueId === g.leagueId ? stageGames : [],
  });
  const m = pageModel(g, g.page, ctxOf(g, move));
  // A game in stages leads with the stage being played now: its week, its move (never "All set" while a stage has one: DN 33).
  // Before the game starts its hero names no stage yet: the first one still to play is the one being set up now (its draft, say).
  const firstOpen = (show.play ?? []).filter((x) => x.stageOf === g.leagueId && !x.over).sort((a, b) => (a.from ?? Infinity) - (b.from ?? Infinity))[0] ?? null;
  const nowStage = m.hero.stages?.find((st) => st.now)?.leagueId ?? firstOpen?.leagueId ?? null;
  const stage = g.plays.kind === "staged" ? ((show.play ?? []).find((x) => x.leagueId === nowStage) ?? null) : null;
  const wg = stage ?? g;
  const wmove = stage ? moveOf(stage) : move;
  const wm = stage ? pageModel(stage, stage.page, ctxOf(stage, wmove)) : m;
  const strip0 = wm.strip;
  // The lock said once: the week's label gives the time, so a lineup that locks when it airs says just that.
  const atAir = show.header?.show.kind !== "sport" && wmove?.kind === "lineup" && strip0.due && !!wg.lineup && !wg.lineup.lockedBy && !wg.lineup.eachGame && !wg.late;
  const strip = atAir ? { ...strip0, title: "Set your lineup", line: wg.lineup!.carried ? "Locks when it airs · last week's stands in till then" : "Locks when it airs" } : strip0;
  // When the page opened (a game that locks game by game is "under way" from its first game's start), read once, not every render.
  const [openedAt] = useState(() => Date.now());
  // A tour's tournament (lane 6 part 25): it starts and is under way, one event, never a week's "first game".
  const tour = raceStep(show.words.episode) !== "week";
  const week = thisWeek(wg, {
    words: show.words,
    sport: show.header?.show.kind === "sport",
    total: (r) => totalWords(wg, r),
    underWay:
      wg.lineup?.eachGame && wg.lineup.airsAt && Date.parse(wg.lineup.airsAt) <= openedAt
        ? `Under way · all locked by ${wg.lineup.eachGame.until ? when(wg.lineup.eachGame.until) : "its last game"}`
        : wg.sheet?.games
          ? Date.parse(wg.sheet.games.first) <= openedAt
            ? tour
              ? "Under way"
              : // The last one's start, said as still to come ("last game Thu 8:20 PM" read as last Thursday's); once it's on, just that.
                Date.parse(wg.sheet.games.last) > openedAt
                ? `Under way · last game starts ${when(wg.sheet.games.last)}`
                : "Under way · on its last game"
            : `${tour ? "Starts" : "First game"} ${when(wg.sheet.games.first)}`
          : // Round e3x: a sport's game that has kicked off is under way, never "First kickoff" at a time already past.
            // The show's next is this game's only inside its span (lane 6 part 36: a one-game game never says the season's next).
            show.header?.show.kind === "sport" && show.upNext?.airAt && Date.parse(show.upNext.airAt) <= openedAt && (wg.to == null || show.upNext.number <= wg.to)
            ? "Under way"
            : null,
    next: show.upNext ? { number: show.upNext.number, when: show.upNext.airAt ? when(show.upNext.airAt) : null } : null,
    move: wmove ? { kind: wmove.kind, due: wmove.due } : null,
    seen: show.seenThrough,
    locked: wg.locked ?? null,
    reveal: show.episodes?.reveal ?? null,
    aired: show.latestAired,
    on: show.upNext?.live ? show.upNext.number : null,
  });
  const runs = g.yourRole === "commissioner" || g.yourRole === "admin";
  const afterCouch = useAfterCouch();
  // The minute's clock (whether its one game has begun: begunOne, below).
  const nowMs = useNow();
  // Every name, square, episode and face is a door (game-sheets.tsx): each a sheet over the last, the path back on top.
  const drill = useDrill();
  const [menu, setMenu] = useState(false);
  const [inviting, setInviting] = useState(false);
  const afterReveal = useAfterReveal();
  // The card's name scrolled under the top: the bar that stays names the game.
  const [away, setAway] = useState(false);
  // A sport's game: the couch's pictures for its teams, else the league's art as you see it (game-art.ts); a show's, its own art.
  const gameArt = useGameArt(show, g);
  const photo = gameArt?.kind === "photo" ? gameArt : gameArt?.kind === "logos" ? gameArt.photo : null;
  const art = photo?.src ?? show.header?.show.backdropUrl ?? show.header?.show.artUrl ?? null;
  const [colour, setColour] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    colourOf(seasonId, art).then((c) => on && setColour(c));
    return () => {
      on = false;
    };
  }, [seasonId, art]);
  const lastEp = week?.last && week.last.result !== "final" ? week.last.episode : null;
  // Read once as the page opens (it renders only once its games are back, so on the phone); the mark is written after.
  const newsKey = `gys:game-news:${wg.leagueId}`;
  const [news] = useState(() => {
    if (lastEp === null) return false;
    try {
      return lastEp > Number(localStorage.getItem(newsKey) ?? 0);
    } catch {
      return false; // No storage (a private window): the result shows as a plain line.
    }
  });
  useEffect(() => {
    if (lastEp === null) return;
    try {
      localStorage.setItem(newsKey, String(Math.max(lastEp, Number(localStorage.getItem(newsKey) ?? 0))));
    } catch {
      // As above.
    }
  }, [lastEp, newsKey]);
  const ended = week?.tone === "out" || week?.tone === "over";
  // The card's sentence, while the game hasn't scored anything for you yet (the spec's "until your first move", as near as the view
  // can tell for every kind of game: a first result follows a first move). For the couch's others it's the game's introduction.
  // Round e3b: no results seen yet, not a total of 0 (a bank at 0, or a team that scored nothing, has been playing all along).
  // BACKLOG 471, 10: never once its game is being counted (its introduction takes the first view the game's score needs).
  const firstVisit = !ended && !week?.last && g.through < 1 && g.early == null;
  // A sport's game (decisions.md 2026-11-30): kicked by what it's about ("Cardinals at 49ers · NFL Week 12"), never the team season it's
  // filed under; titled by a name someone gave it, else its one question ("Who wins?") with its kind under it.
  const sportLeague = show.header?.sportsLeague ?? null;
  const singleGame = oneGame(g);
  const leagueNow = useLeaguesNow(sportLeague ? [sportLeague] : [])[0]?.data;
  const asksQ = useGameQuestions(seasonId, g.leagueId, null, !!sportLeague && singleGame);
  // Its game's read beside its questions, not after them: a Call it forwards to the matchup on both (ToMatchup reads it from the
  // cache), one wait fewer (release 1.1, the NBA live test: a skeleton for seconds before the matchup).
  const onIt = useEpisodeGames(sportLeague && singleGame ? seasonId : null, g.from);
  const asks = asksQ.data?.questions;
  const sportTitle = sportLeague && show.header
    ? sportsTitle({
        name: g.name,
        from: g.from,
        to: g.to,
        names: show.header.gameNames ?? null,
        season: show.header.show.name,
        league: leagueNow?.leagueName ?? sportLeague.split("/").pop()!.toUpperCase(),
        ask: asks?.length === 1 ? asks[0].ask : null,
        pick: asks?.length === 1 ? asks[0].pick : null,
        answer: asks?.length === 1 ? asks[0].answer : null,
      })
    : null;
  // Lane 6 part 22 (S7): a question of several picks under the kind's title says what each is worth, once (never the rules' "Everyone
  // answers one question: ... (pick 3)").
  // Its own picks as named faces in the card, right or not once settled as far as you've seen (fresh picks' card size); each one's stat
  // so far once the score is open to you (PickStatsOf, mounted below only then).
  const [pickStats, setPickStats] = useState<PickStats | null>(null);
  const picksRow = (() => {
    const q = asks?.length === 1 && (asks[0].pick ?? 1) > 1 ? asks[0] : null;
    const ids = q && Array.isArray(q.mine) ? (q.mine as unknown[]).filter((x): x is string => typeof x === "string") : [];
    if (!q || !ids.length) return null;
    const v = q.verdict?.state === "known" ? q.verdict : null;
    // What they do adds up (Pick a few): each one's own number, nobody right or wrong.
    const sum = q.settle?.by === "stat" && q.settle.take === "sum";
    const known = v && !sum ? v.right : null;
    return ids.map((id) => {
      const f = q.faces?.find((x) => x.id === id);
      return { id, name: f?.name ?? "someone", photo: f?.photo ?? null, right: known ? known.includes(id) : null, points: q.points, ...(sum ? { scored: v ? (v.worth?.[id] ?? 0) : null } : {}), stat: pickStats?.[id] ?? null };
    });
  })();
  const severalPicks =
    asks?.length === 1 && asks[0].answer === "bracket"
      ? `${asks[0].points} ${asks[0].points === 1 ? "point" : "points"} for each one right in the first round${asks[0].rounds === "same" ? " and every round after" : ", double each round after"}.`
      : asks?.length === 1 && (asks[0].pick ?? 1) > 1
        ? asks[0].settle?.by === "stat" && asks[0].settle.take === "sum"
          ? "What they do adds up."
          : `${asks[0].points} ${asks[0].points === 1 ? "point" : "points"} for each one right.`
        : null;
  // A one-game sports game of one question (a side, over/under, yes/no, a choice): its page is the game (sports/sport-game-page.tsx).
  const sportQ = sportTitle && sportLeague && singleGame ? sportOneQuestion(asks) : null;
  // A game on one matchup (docs/design-round/one-matchup-spec.md): one page for every kind, the matchup's own head on it (sports/one-matchup.tsx).
  // Only between two teams, and only where its episode is that one game: a tour's event and a week's games keep their pages below.
  const oneMatchup = sportLeague && singleGame && sportOf(sportLeague) instanceof TeamSport && oneMatchupAsks(asks) ? (onIt.data ? (onIt.data.games.length === 1 && onIt.data.games[0].league === sportLeague ? onIt.data.games[0].event : null) : onIt.isPending ? "pending" : null) : null;
  // BACKLOG 471, 10: a sport's draft on one game (the Game-night draft): the game itself under your place, its score and clock live
  // (held as the spoiler shield holds it) and its watch along, in the place of the card that said "Under way · Game 1".
  // A week's Pick'em: one question about each game of the week (piece 2's slate page), never a one-game card.
  const slateQ = sportLeague && singleGame ? slateQuestion(asks) : null;
  // Until its questions are read a sport's one-episode game may be a week's slate: draw neither page (the slow filmstrip: the old
  // page drew, then vanished).
  // Opened from one of its games (`?on=`), and whether the week is picks head to head (no team, no lineup: lane 6 part 52).
  const onGame = useOnGame();
  const pickemWeek = !!wg.matchups?.right;
  const slatePending = !!sportLeague && singleGame && !asks && !asksQ.isError;
  // Lane 6 part 24 (S8): a bracket once it's locked: its card (sports/bracket.tsx) in place of the one game's (a draw has no one game),
  // the plate's line its glance (lib/sports/bracket-words.ts).
  const bracketQ = sportLeague && singleGame ? (asks?.find((a) => a.answer === "bracket" && a.bracket) ?? null) : null;
  const sportOne = !!sportLeague && !sportQ && !slateQ && !(singleGame && !asks) && g.from !== null && g.last != null && g.last === g.from;
  // Its introduction only until the teams are drafted and its game has begun (the review: it took the first view the game needs).
  const introDone = sportOne && !!g.you?.team.length;
  // Its one game begun (the schedule's next is past it, or its start has come), whatever the strip says (a lineup's game shows its
  // lineup there).
  const begunOne = sportOne && (!show.upNext || show.upNext.number > (g.from ?? 1) || (!!show.upNext.airAt && Date.parse(show.upNext.airAt) <= nowMs));
  // The move, in the card: the one yellow plate while it's due; a game's other moves (a claim in, answers saved) as a quiet plate;
  // a lineup that's set, one plain line to change it.
  const lineupMove = wmove?.kind === "lineup" || wmove?.kind === "pick";
  // A set lineup still open, said as one plain line to change it (its words behind or early: not seen the results yet).
  // A sport's says which week it changes, never a question (lane 6 part 7, the main session: the page above is the held week's).
  const changeWords = week?.tone === "behind" || week?.tone === "early" ? (sportLeague ? (wg.lineup?.locked && wg.ahead ? `Change your ${epName(show.words, wg.ahead.episode, "short")} lineup` : wg.lineup ? `Set ${epName(show.words, wg.lineup.episode, "short")}'s lineup` : "Change your lineup") : "Not watched it yet? Change your lineup") : "Change your lineup";
  // BACKLOG 469's listed item (found again by the preseason's runs, 2026-12-12): optional add/drops open took the line's place, so a
  // set lineup opened only from the matchup. Both are said: the lineup's line first, the add/drops' under it.
  // Out of the championship, a lineup still open is still yours to change: its week counts in your points (BACKLOG 469 i, the user
  // 2026-12-12: Week 17 kept for the seats out of it). Only a season that's over has nothing to change.
  const over = week?.tone === "over";
  const lineupOpen = !!week && !over && lineupChangeable(wg.lineup) && !strip.due;
  const changeButton = (
    <button
      type="button"
      data-week-change
      onClick={() => openMoves("lineup", wg.leagueId)}
      className="mt-0.5 inline-flex min-h-11 items-center text-row font-semibold underline decoration-border underline-offset-[4px]"
    >
      {changeWords}
    </button>
  );
  const plain = (child: ReactNode, more: ReactNode = null) => (
    <div data-game-strip={strip.kind} data-game-due="no">
      {child}
      {more}
    </div>
  );
  // `quiet`: the held week's Show is the page's yellow (lane 6 part 55, One yellow a screen): a due call under it keeps its plate, its
  // tag gone quiet, and says its own week where the plate above is another's ("Wk 13 · Who wins?" under Wk 12's matchup).
  const movePart =
    week && lineupMove && !strip.due ? (
      over || !wmove || !("tab" in wmove.go) || (!!wg.lineup && !lineupChangeable(wg.lineup)) ? (
        // The held week's locked, and a later one's open (rule 2, lane 6 part 57): its lineup, one line, always a way to it.
        plain(sportLeague && wg.ahead && !over ? changeButton : null)
      ) : plain(
        <button
          type="button"
          data-week-change
          onClick={() => wmove && "tab" in wmove.go && openMoves(wmove.go.tab, wg.leagueId)}
          className="mt-0.5 inline-flex min-h-11 items-center text-row font-semibold underline decoration-border underline-offset-[4px]"
        >
          {changeWords}
        </button>,
        wg.lineup && wg.twists?.captain?.castawayId ? (
          <p data-page-captain className="mt-0.5 text-detail text-muted-foreground">
            {`Captain: ${calledOf(wg.cast.find((c) => c.id === wg.twists.captain!.castawayId))} ×${timesSay(wg.twists.captain.times)}`}
          </p>
        ) : null
      )
    ) : ended && !strip.due ? (
      plain(lineupOpen ? changeButton : null)
    ) : sportOne && (strip.kind === "start" || (strip.kind === "set" && wg.through < (wg.from ?? 1))) && !strip.due ? (
      plain(null)
    ) : strip.tells != null && week?.episode === strip.tells && week.label.includes(" · ") ? (
      // The week's plate above says when, or that it's under way (lane 6 part 58): not said twice.
      plain(null)
    ) : !strip.due && strip.go && !strip.inPlace && strip.tag !== "Draft" ? (
      <>
        {lineupOpen && changeButton}
        <OptionalLine strip={strip} g={wg} show={show} />
      </>
    ) : (
      <Strip strip={strip} g={wg} show={show} className="mt-3" />
    );
  const paced = !!wg.catchUp && wg.catchUp.latest >= wg.catchUp.week && wg.revealFirst === null;
  const revealEp = wg.revealFirst ?? (paced ? wg.catchUp!.week : (show.episodes?.reveal?.episode ?? null));
  const [revealing, setRevealing] = useState(false);
  // What went wrong with the last reveal, said in its ask (l1-release-shape.md, part 2).
  const [revealError, setRevealError] = useState<string | null>(null);
  // Round e3x: nothing counted for you yet while a result waits for you to show it: the table and your team say so, never a 0 each.
  // BACKLOG 471, 10: its one game under way and not counted for you (its score held: the spoiler shield), never a 0 each: at your
  // own pace its points come with its result, else from Show the score (the game's card, above) on.
  // A squares game's board holds its own pays and live square by the score's hold (sports/squares.tsx): never "score hidden" over it.
  // Shown (or never held), a game whose points come only at its final (Pick a few: who tops the stat) says so, never "Hidden" over a
  // score you're looking at (lane 6 part 36).
  // Behind live on one of the week's games, a season counts it as of there (lane 6 part 64): the plate says where that is.
  const behindIn = useBehindIn(sportLeague && wg.weekLive ? seasonId : null, week?.episode ?? null, sportLeague);
  const oneOpen = useOneGameOpen(seasonId, sportOne ? (g.from ?? null) : null, sportLeague);
  const notYet = sportOne && begunOne && !wg.squares && wg.early == null && !wg.over && wg.through < (wg.from ?? 1);
  // Over, and you're behind it on your own clock, or hold its score (lane 6 part 63): the page told how it ended, under "Score hidden".
  const behindIt = sportOne && begunOne && !wg.squares && wg.over && oneOpen === false;
  const heldLabel = `${epName(show.words, g.from ?? 1, "tag")} · Under way`;
  // The same words from the start on, over or not: a page that changes at the final says it's over, and that there's no overtime (the live test of 12-22).
  const oneHeldWords = "Hidden: show the score to count the points.";
  const liveHeld = (notYet && oneOpen === false) || behindIt ? oneHeldWords : null;
  const liveLater = notYet && oneOpen === true ? "Points count at the final." : null;
  // A sport's one game says the score, never its episode's short name (the NBA live test: "Hidden until you show G 1's results").
  const heldWords = revealEp !== null && wg.through < (wg.from ?? 1) && revealEp >= (wg.from ?? 1) ? (sportOne ? oneHeldWords : `Hidden until you show ${possessive(epName(show.words, revealEp, "short"))} results.`) : (liveHeld ?? liveLater);
  // Several questions on one game, its score held: what you said, in the place of a table of dashes (lane 6 part 64).
  const heldSheet = (liveHeld || (sportOne && !!heldWords && heldWords !== liveLater)) && !!wg.you && (asks?.length ?? 0) > 1 && asksQ.data ? asksQ.data : null;
  // Lane 6 part 32: a sport's one-game draft, done, has your team as named faces in its card, as Pick a few's picks are (who you have
  // isn't a spoiler); each one's points once they count as far as you've seen, nothing under them while held.
  const teamRow =
    !picksRow && sportLeague && singleGame && !wg.squares && !wg.lineup && week?.label !== "The draft" && wg.you?.team.length
      ? wg.you.team.map((id) => {
          const c = faceIn(wg, id);
          const counting = !heldWords && (wg.through >= (wg.from ?? 1) || wg.early != null);
          return { id, name: c?.name ?? "someone", photo: c?.photo ?? null, right: null, points: 0, scored: counting ? (c?.points ?? 0) : null };
        })
      : null;
  const plateFaces = picksRow ?? teamRow;
  // A sport's one-game game at its final (lane 6 part 32: the reveal lands on it): what your picks did, then the lead.
  // Called off over a player who never got in (lane 6 part 63): that, and who, never "Tied 1st" on nothing.
  const calledOff = asks?.length === 1 && asks[0].verdict?.state === "off" && asks[0].verdict.sat ? `Called off · ${asks[0].verdict.why.split(":")[0]}` : null;
  const sportFinal =
    sportLeague && singleGame && !wg.squares && wg.over && wg.you
      ? calledOff ?? oneGameFinal(wg, picksRow?.every((p) => p.right !== null) ? `${picksRow.filter((p) => p.right).length} of ${picksRow.length} right` : teamRow || picksRow?.some((p) => "scored" in p) ? `${num(wg.you.total)} points` : null, !!teamRow)
      : null;
  // Round e3b, the reveal (docs/design-round/e3b-reveal-spec.md): at your own pace your move for the episode comes before its reveal.
  // While it's undone the move is the card's primary and the reveal asks first (PaceAsk: have you started it?); once it's in, the
  // reveal is primary again with the move's line beside it.
  const moveWord = paced ? moveWordOf(wg) : null;
  const moveDue = !!moveWord && !movedIn(wg);
  // A team to pick, or the teams to draw, is due whether you've started the episode or not; any other move closed as you started it.
  const first = moveWord === "team" || moveWord === "draft";
  const started = paced && wg.watching === wg.catchUp!.week;
  // Every Reveal asks first (the user, 2026-12-18): with your move undone, have you started it (PaceAsk); with it in, watched all of
  // it (RevealAsk, as Tonight's control asks).
  const [asking, setAsking] = useState<"move" | "watched" | null>(null);
  // Not at your own pace: the airing reveal's ask, then the reveal on Tonight (the second review: it opened at once).
  const airAsk = useRevealAsk(show);
  // A show's, at your own pace: the reveal itself, as Tonight's I've seen it plays it (a note said "revealed" and the page changed under it).
  const pacedReveal = usePaceReveal(show, paced && !sportLeague ? paceRevealOf(show, wg) : null);
  const epShort = revealEp !== null ? epName(show.words, revealEp, "short") : "";
  const toMove = () => (moveWord === "team" ? pacedReveal.pickTeam() : moveWord === "draft" ? nav.push(draftRoom(seasonId, wg)) : goToMove(wg, show));
  // Somebody else's to draw: who, and that it comes first.
  const theirs = moveWord === "draft" && wg.pace?.draft === "waiting" && wg.yourRole !== "commissioner" && wg.yourRole !== "admin";
  const inFlight = useRef(false);
  const revealHere = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRevealing(true);
    setRevealError(null);
    try {
      await couches.catchUp(seasonId, couchId, wg.leagueId, revealEp!);
      await afterCouch();
      setAsking(null);
      toast(sportLeague ? `${epName(show.words, revealEp!, "long")}'s results are in` : `${epName(show.words, revealEp!, "long")} revealed`);
    } catch (e) {
      // Said in place, in the ask, everything free again (l1-release-shape.md, part 2).
      setRevealError(`Didn't reveal: ${(e as Error).message}`);
      // An error isn't proof nothing was written (the server's refusal after its write, a team behind; an answer lost on the way): the
      // reads are read again either way, so Tonight and the Games tab never stay an episode back.
      void afterCouch().catch(() => {});
    } finally {
      inFlight.current = false;
      setRevealing(false);
    }
  };
  const showWeek = () => (paced ? setAsking(moveDue ? "move" : "watched") : revealEp !== null && airAsk.ask(revealEp));
  // Lane 6 part 7: the matchup sheet of the held week shows it through this same Show (sports/week-show.ts).
  useRegisterWeekShow(sportLeague ? wg.leagueId : null, sportLeague && week && (week.tone === "behind" || week.tone === "early") && revealEp !== null ? { episode: revealEp, moveDue, go: showWeek } : null);
  // A sport's week at your own pace (round e3n, carried in from e3b): its results are shown, not watched (a week is a dozen games),
  // and while the lineup is undone it comes first, the reveal plain under it.
  // One sports reveal (BACKLOG 216) and one yellow (lane 6 part 23, the main session's One Move Rule): while the shield holds a
  // sport's one-game game, its card's Show the score shows this game's results, so the page draws no second reveal beside it (Bills at
  // Chiefs' held page had "Reveal Bills at Chiefs" and Watch along yellow at once, over Show the score); held otherwise (your own pace),
  // the reveal stays but quiet: the card's Watch along is the yellow once it's begun.
  // The held week's one Show (lane 6 part 48): this reveal, and the card's own Show only where there's none.
  // And only a game's own: "Show Pistons at Thunder's results" led tonight's Pistons at Hawks, last night's game on the same team's season
  // (the live night of 2026-12-23). A sport asks nothing of what came before (rule 2).
  const itsOwn = !sportLeague || wg.from == null || revealEp === null || revealEp >= wg.from;
  const weekRevealHere = !!week && itsOwn && weekShowOf(week.tone, { revealEp, begunHeld: false, oneGameHeld: sportOne && !!liveHeld }) === "reveal";
  // Never the yellow (partway-spec.md: somebody who hasn't seen the week isn't offered its results as the thing to do).
  const revealTone = moveDue || (sportOne && begunOne) ? "optional" : "ink";
  const reveal =
    week && weekRevealHere && revealEp !== null ? (
      <div className="mt-3" data-week-reveal>
        {/* Lane 6 part 7 (the main session: no white plates): the reveal's own button, the yellow unless your move comes first. */}
        <Btn tone={revealTone} wide disabled={revealing} onClick={showWeek}>
          {revealing ? (sportLeague ? "Showing…" : "Revealing…") : paced ? (sportLeague ? `Show ${epShort}'s results` : `I've watched ${epShort} · Reveal`) : week.tone === "early" ? `Reveal ${epShort}'s early results` : sportLeague ? `Show ${epShort}'s results` : `Reveal ${epShort}`}
        </Btn>
        {!(sportLeague && paced) && <p className="mt-1.5 text-detail text-muted-foreground">{paced ? "Results for this game, at your own pace." : sportLeague ? `It shows for every game you play on ${show.header?.show.name ?? "this league"}.` : `One reveal for every game you play on ${show.header?.show.name ?? "this show"}.`}</p>}
      </div>
    ) : null;
  // Its settings (docs/design-round/game-board-shape.md): the first row of its ⋯, for everybody on its couch; whoever runs it changes them, everybody else sees how it's set.
  // An archived game's page is a look-in (lane 1 part 5): its menu down to the rules and your sheet.
  const manage = show.couch && !guest && !g.solo && !g.archived ? () => settingsPage.showWith({ game: g.leagueId, from: "game" }) : undefined;
  // The league page (docs/design-round/show-games-build.md, slice 1): a show's game, once the header says so. A sport's game, and a
  // one-episode show game (Lane B designs it), keep today's page whole.
  // A show's game, one-episode games included (slice 5: no Standings, Final with Play again); a sport's keeps today's page.
  const league = show.header?.show.kind !== "sport" && !sportLeague;
  const look = usePeopleLook(g.table.map((r) => ({ id: r.userId ?? r.playerId, name: r.name })));
  // Your move where it isn't the yellow: in (and yours to change till you start), somebody else's to do first, or closed with nothing in as you started.
  const moveLine = !moveWord
    ? null
    : !moveDue
      ? { label: madeLabel(moveWord, epShort), go: started ? null : toMove }
      : theirs
        ? { label: `${wg.draftSoon?.runBy ? firstName(wg.draftSoon.runBy) : "Whoever started it"} ${wg.pace?.by === "hat" ? "draws the teams" : "starts the draft"} first`, go: null }
        : started && !first
          ? { label: missedMove({ kind: moveWord, ep: epShort, guessed: !!g.pick?.guesses }).title, go: null }
          : null;
  const leagueReveal =
    week && (week.tone === "behind" || week.tone === "early") && revealEp !== null
      ? {
          early: week.tone === "early",
          busy: pacedReveal.busy,
          go: () => (paced ? pacedReveal.start() : airAsk.ask(revealEp)),
          // (Calls say when they close, on their own rows right under it.)
          move: moveDue && moveWord && !theirs && (first || !started) ? { label: moveLabel(wg, epShort, show.words), go: toMove, line: first || moveWord === "calls" ? null : "Open until you start watching" } : null,
          made: moveLine,
        }
      : null;
  // The title card's kicker and name, and the bar that stays once it's scrolled away says the same (lane 6 part 26: the bar said a
  // built name, "BRACKET · US OPEN", under a card titled "Bracket"), and so does a sport's reveal ask.
  const titleKicker = slateQ || slatePending ? (leagueNow?.leagueName ?? sportLeague?.split("/").pop()?.toUpperCase() ?? "") : sportTitle ? sportTitle.kicker : show.header ? kickerOf(show.header.show.name, show.header) : "";
  const turn = turnIn(g.name);
  const titleName = slateQ || slatePending ? (turn ? `${turn} picks` : "The week's picks") : sportTitle ? sportTitle.title : nameAlone(g);
  // A week's picks has the one name, on its card, on its ⋯ and as somebody leaves it: it was "Pick'em · Week 16" to whoever left "Week 16 picks".
  const called = turn && (slateQ || slatePending) ? titleName : sportTitle ? g.name : nameAlone(g);
  const leave = useLeave({ seasonId, couchId: guest ? null : (show.couch?.id ?? null), leagueId: g.leagueId, name: called, picks: g.gameType === "questions", after: afterReveal });
  // Who's in it with you, by first name up to three ("You, Riley and Sam"), else how many ("You and 5 others").
  const others = wg.table.filter((r) => !r.you).map((r) => r.name.split(" ")[0]);
  const withWhom = !others.length ? "Just you" : others.length <= 3 ? `You${others.length > 1 ? `, ${others.slice(0, -1).join(", ")}` : ""} and ${others.at(-1)}` : `You and ${plural(others.length, "other")}`;
  const oneTitle = builtName(g.name) ? kindOf(g.name) : g.name;
  const barShow = sportTitle || slateQ || slatePending ? titleKicker : (show.header?.show.name ?? "");
  const ask = !paced ? (
    airAsk.node
  ) : !sportLeague ? (
    pacedReveal.node
  ) : (
    <>
      <PaceAsk show={show} open={asking === "move"} onOpenChange={(o) => (setAsking(o ? "move" : null), setRevealError(null))} ep={revealEp} missing={[wg]} reach={revealEp !== null ? playsNextLine({ ...wg, name: "this game" }, epName(show.words, revealEp, "long"), !!sportLeague) : ""} busy={revealing} error={revealError} onReveal={() => void revealHere()} />
      {revealEp !== null && (
        <RevealAsk
          open={asking === "watched"}
          onOpenChange={(o) => (setAsking(o ? "watched" : null), setRevealError(null))}
          title={sportLeague ? `Ready for ${epName(show.words, revealEp, "long")}'s results?` : `Watched all of ${epName(show.words, revealEp, "long")}?`}
          subtitle={titleName}
          error={revealError}
          data={{ "data-reveal-ask": revealEp }}
          // How far it reaches: this game and the games of yours its reveal carries (the server's catchUp.along, by the rule that moves
          // them, late-join.ts carriedTo); never every game catching up on the episode (one not linked stays: the second review).
          line={playsNextLine({ ...wg, name: "this game" }, epName(show.words, revealEp, "long"), !!sportLeague)}
          busy={revealing}
          busyLabel={sportLeague ? "Showing…" : "Revealing…"}
          onYes={() => void revealHere()}
        />
      )}
    </>
  );
  // On the couch, playing none of it (show games slice 3; the games read's watcher view): the league page with Join first.
  const watching = !g.you && !g.yourRole && !show.readOnly && !!show.couch;
  // The league page's one colour each (people-look.tsx), for it and its sheets; a sport's page too (BACKLOG 471, 12: Fan and Drive-by
  // one blue, two F's, in a table of four).
  const withLook = (n: ReactNode) => (league || sportLeague ? <LookProvider look={look}>{n}</LookProvider> : n);
  // A one-game sports game asking who wins (the couch's Call it, a one-game Pick'em) is its game's matchup screen now (the general
  // redesign's piece 1, docs/design-round/matchup-spec.md: the Call it page and the game's sheet showed one game twice): its page goes
  // there, the address kept as a way in.
  if (oneMatchup === "pending") return <Loading onBack={onBack} />;
  if (!oneMatchup && sportQ?.answer === "side" && sportLeague) return <ToMatchup seasonId={seasonId} episode={g.from} league={sportLeague} onBack={onBack} />;
  // A ceremony's ballot has pages of its own over the whole screen, and the game's sheets over them (docs/design-round/award-shows-spec.md).
  const ballot = isBallotGame(g), couchOf = show.couch && !guest ? { id: show.couch.id, name: show.couch.name } : null;
  return withLook(
    <div data-game-page={g.leagueId} data-game-main={m.main} data-game-phase={m.phase} data-game-layout={league ? "league" : "page"} className="pb-16 has-[[data-cap-foot]]:pb-0">
      {ask}
      {ballot ? (
        <BallotGame seasonId={seasonId} leagueId={g.leagueId} couch={couchOf} onBack={onBack} onMenu={() => setMenu(true)} onInvite={show.couch && !guest && !g.solo && !g.over && !g.archived && g.yourRole ? () => setInviting(true) : null} />
      ) : league ? (
        <>
          <div className="sticky top-0 z-20 h-0" data-game-namebar={away ? "on" : "off"}>
            <div aria-hidden={!away} inert={!away} className={`bg-background/95 shadow-[0_1px_0_var(--border)] backdrop-blur transition-opacity duration-200 motion-reduce:transition-none ${away ? "opacity-100" : "pointer-events-none opacity-0"}`}>
              <TopBar onBack={onBack} show={show.header?.show.name ?? ""} game={nameAlone(g)} onMenu={() => setMenu(true)} />
            </div>
          </div>
          <LeaguePage
            show={show}
            g={g}
            wg={wg}
            m={m}
            wm={wm}
            strip={strip}
            week={week}
            moveKind={wmove?.kind ?? null}
            drill={drill}
            runs={runs}
            onBack={onBack}
            onMenu={() => setMenu(true)}
           
            art={{ src: art, colour, position: photo?.position ?? null }}
            reveal={leagueReveal}
            news={news}
            firstVisit={firstVisit}
            waivers={waivers?.find((w) => w.leagueId === wg.leagueId)}
            twist={twist}
            stage={stage}
            stageDone={(show.play ?? []).filter((x) => x.stageOf === g.leagueId && x.leagueId !== stage?.leagueId && x.over)}
            onAway={setAway}
            watcher={watching}
            draft={drafts?.find((d) => d.leagueId === wg.leagueId) ?? null}
            roles={roles}
          />
          {/* How it works, from How to play: a show's tabs have their own (screens/show-space.tsx), and a game's page had none to open. */}
          {show.header && <HowItWorksPage seasonId={seasonId} couchId={show.couch?.id ?? null} name={show.header.show.name} seasonNumber={show.header.seasonNumber} seasonCalled={show.header.seasonCalled} artUrl={show.header.show.artUrl} back="Back" />}
          <ScoringPage show={show} games={wg === g ? [g] : [wg, g]} art={art} />
        </>
      ) : oneMatchup && sportLeague ? (
      <>
      <div className="sticky top-0 z-20 h-0" data-game-namebar={away ? "on" : "off"}>
        <div aria-hidden={!away} inert={!away} className={`bg-background/95 shadow-[0_1px_0_var(--border)] backdrop-blur transition-opacity duration-200 motion-reduce:transition-none ${away ? "opacity-100" : "pointer-events-none opacity-0"}`}>
          <TopBar onBack={onBack} show={titleKicker} game={oneTitle} onMenu={() => setMenu(true)} />
        </div>
      </div>
      <TopBar onBack={onBack} show="" onMenu={() => setMenu(true)} />
      <OneMatchup
        show={show}
        seasonId={seasonId}
        g={wg}
        m={wm}
        strip={strip}
        week={week}
        league={sportLeague}
        event={oneMatchup}
        title={oneTitle}
        pending={!asks && !asksQ.isError}
        d={asksQ.data}
        drill={drill}
        reveal={reveal}
        join={watching && show.couch ? <JoinHere couchId={show.couch.id} leagueId={g.leagueId} /> : null}
        again={wg.over && !behindIt && wg.to !== null ? <AgainRow show={show} g={wg} /> : null}
        onAway={setAway}
      />
      </>
      ) : (
      <>
      {/* The bar that stays: once the card's name has scrolled under the top, the game's name and the way back (the check's P2). */}
      <div className="sticky top-0 z-20 h-0" data-game-namebar={away ? "on" : "off"}>
        <div aria-hidden={!away} inert={!away} className={`bg-background/95 shadow-[0_1px_0_var(--border)] backdrop-blur transition-opacity duration-200 motion-reduce:transition-none ${away ? "opacity-100" : "pointer-events-none opacity-0"}`}>
          <TopBar
            onBack={onBack}
            show={barShow}
            game={titleName}
            onMenu={() => setMenu(true)}
           
          />
        </div>
      </div>
      <header className="relative overflow-hidden pb-3" data-game-title>
        <Backdrop art={art} colour={colour} position={photo?.position ?? null} />
        <div className="relative">
          {/* The bar's centre stays empty: the card under it names the game, once (b1-title-card-spec.md, "The header"). */}
          <TopBar onBack={onBack} show="" onMenu={() => setMenu(true)} />
        </div>
        {gameArt?.kind === "logos" && <Logos srcs={gameArt.srcs} />}
        <GameTitleCard
          kicker={titleKicker}
          // A week's Pick'em: its own name, the week said once, by the slate's heading (PFD: one week label a first view).
          // Named by what you do (piece 3, lib/sports/play-name.ts): This week's picks while a game's still open, else its week's.
          name={titleName}
          // One of the matchup's questions is its own title, and How it plays says the rest: nothing under it ("... · Everyone answers one
          // question: hurts gets 214 or more passing yards (213.5)", lane 6 part 61).
          sentence={slateQ || slatePending || (asks?.length === 1 && ASK_ID.test(asks[0].id)) ? null : sportTitle?.label && severalPicks ? `${sportTitle.label} ${severalPicks}` : sportTitle?.label ? `${sportTitle.label}${firstVisit && g.sentence ? ` · ${g.sentence}` : ""}` : firstVisit && g.sentence && !introDone ? (wg.squares ? squaresRule(wg.squares) : sportIntro(sportLine(inShowWords(g.sentence, show.words), sportLeague, sportOne), sportLeague ? (wg.categories ?? null) : null, show.words.episode)) : null}
          onAway={setAway}
        />
        {/* On the couch, playing none of it: the join in place, as a show game's page has it (BACKLOG 558's JoinStart; the live test,
            2026-12-20: a sports game's page, the Games sheet's "join" row lands here, had no way in). */}
        {watching && sportLeague && show.couch && <JoinHere couchId={show.couch.id} leagueId={g.leagueId} />}
        {m.hero.stages && <Stages stages={m.hero.stages} seasonId={seasonId} />}
        {g.plays.kind === "staged" && (
          <StagesDone games={(show.play ?? []).filter((x) => x.stageOf === g.leagueId && x.leagueId !== stage?.leagueId && x.over)} />
        )}
        {sportQ && sportLeague ? (
          <>
            {/* Settled: how it went first, above the game (docs/design-round/sports-results-pfd-eval.md: the result was fourth). */}
            {/* `relative`: over the header's backdrop, as the game's card is. */}
            {(sportQ.verdict?.state === "known" || sportQ.verdict?.state === "off") && (
              <div className="relative">
                <SportPicks seasonId={seasonId} leagueId={g.leagueId} league={sportLeague} q={sportQ} refetch={() => void asksQ.refetch()} part="result" />
              </div>
            )}
            <SportGameCard seasonId={seasonId} episode={g.from} league={sportLeague} />
          </>
        ) : slateQ || slatePending ? null : (
        <div className="relative mt-2">
          {/* Squares (lane 6 part 15): who's playing in one small row; the board under it says how it stands. */}
          {week && wg.squares ? (
            <SquaresPlate g={wg} />
          ) : week ? (
            <WeekBlock
              g={wg}
              w={
                strip.due && week.tone === "due"
                  ? { ...week, state: "" }
                  : bracketQ?.bracket && !wg.over && week.kind === "standing"
                  ? { ...week, state: bracketPlate({ champion: bracketQ.bracket.champion?.name ?? null, held: bracketQ.bracket.held, tally: tallyOf(bracketQ.bracket.standing) }, wg.players) }
                  : behindIt && week.kind === "standing"
                    ? { ...week, label: heldLabel, tone: "plain", state: plateFaces ? withWhom : `${wg.players} playing · score hidden`, ...(plateFaces ? { picks: plateFaces.map((p) => ({ ...p, right: null })) } : {}) }
                  : wg.over && week.kind === "standing"
                    ? week.ended && !calledOff
                      ? { ...week, ended: picksRow?.every((p) => p.right !== null) && week.ended.you ? { ...week.ended, you: { ...week.ended.you, value: `${picksRow.filter((p) => p.right).length} of ${picksRow.length} right` } } : week.ended, ...(plateFaces ? { picks: plateFaces } : {}) }
                      : { ...week, ended: null, state: sportFinal ?? finalLine(wg), ...(plateFaces ? { picks: plateFaces } : {}) }
                    : // BACKLOG 471: held for you (its score, or its result at your own pace), never "nothing counted yet".
                      // Under your picked players' faces, the people in it by name, never "3 playing" (read as three of your picks: lane 6
                      // part 26), and no "hidden" a third time (the score's card under it says so).
                      heldWords && week.kind === "standing" && /nothing counted yet/.test(week.state)
                      ? { ...week, ...(liveHeld ? { label: heldLabel } : {}), state: plateFaces ? withWhom : `${wg.players} playing · ${liveHeld ? "score hidden" : liveLater ? "points at the final" : "result hidden"}`, ...(plateFaces ? { picks: plateFaces } : {}) }
                      : plateFaces
                        ? { ...week, picks: plateFaces }
                        : week
              }
              colour={week.tone === "out" ? null : colour}
              note={waiverLine(waivers?.find((w) => w.leagueId === wg.leagueId), wg, when)}
              news={news}
              move={moveDue && movePart ? <>{movePart}{reveal}</> : movePart}
              reveal={moveDue && movePart ? null : reveal}
              revealHere={weekRevealHere}
              words={show.words}
              behind={behindIn}
              league={sportLeague}
              onMatchup={(n) => (week.kind === "matchup" && n !== null ? drill.open({ kind: "matchup", playerId: wg.playerId, episode: n }) : wg.you && drill.open({ kind: "person", playerId: wg.you.playerId, episode: n }))}
              onLast={(n, pid) => drill.open({ kind: "matchup", playerId: pid ?? wg.playerId, episode: n })}
            />
          ) : (
            <Strip strip={strip} g={wg} show={show} className="mx-4" />
          )}
          {/* Squares still being taken: the board (the move) before the game's card and its watch along (that starts at kickoff); over,
              the board is the result (lane 6 part 15: "You won the final" sat under the scoreboard). */}
          {(wg.squares?.open || (wg.squares && wg.over)) && sportLeague && <SquaresBoard g={wg} seasonId={seasonId} league={sportLeague} />}
          {bracketQ && sportLeague ? (
            <BracketCard q={bracketQ} seasonId={seasonId} episode={g.from} league={sportLeague} onShown={() => void (afterReveal(), asksQ.refetch())} />
          ) : (
            // A bracket still open has no one game to draw either: its picker is the move above.
            sportOne && sportLeague && !asks?.some((a) => a.answer === "bracket") && <SportGameCard seasonId={seasonId} episode={g.from} league={sportLeague} onShown={() => void afterReveal()} />
          )}
          {/* Pick a few's stat by pick (the main session, 12-21): read live only while the score is open to you, never while held. */}
          {sportOne && sportLeague && begunOne && oneOpen === true && asks?.length === 1 && (asks[0].pick ?? 1) > 1 && (
            <PickStatsOf seasonId={seasonId} episode={g.from} league={sportLeague} couchId={couchId} g={wg} onStats={setPickStats} />
          )}
        </div>
        )}
      </header>
      {/* Lane 6 S4: a sport's categories game, how its categories stand (sports/categories.tsx); held, nothing of them. */}
      {wg.categories && !heldWords && <CategoriesCard g={wg} league={sportLeague ?? ""} words={show.words} />}
      {/* Lane 6 S5: a squares game's board (sports/squares.tsx): take squares, the digits, the pays, who has what. It's the game's
          standings too, so the season grid and your sheet stay off. */}
      {wg.squares && !wg.squares.open && !wg.over && sportLeague && <SquaresBoard g={wg} seasonId={seasonId} league={sportLeague} />}
      {sportQ && sportLeague && (
        <>
          <SportPicks seasonId={seasonId} leagueId={g.leagueId} league={sportLeague} q={sportQ} refetch={() => void asksQ.refetch()} part={sportQ.verdict?.state === "known" || sportQ.verdict?.state === "off" ? "picks" : "all"} />
          <SportHowItPlays q={sportQ} />
        </>
      )}
      {!sportQ && (
      <>
      {slateQ && sportLeague ? (
        // A week's Pick'em (one question about each game of the week): the slate page (sports/slate.tsx), your line, the standings
        // counted as the finals come in and a row a game, in place of the one-game card and the show game's parts.
        <SlatePage seasonId={seasonId} leagueId={g.leagueId} episode={g.from} q={slateQ} inGame={!!g.you} weekLabel={g.from != null ? epTitle(show.words, g.from) : "This week"} couchId={show.couch?.id ?? null} />
      ) : slatePending ? (
        // A screen tall: nothing below shows until the page is drawn once (the slow filmstrip: How it plays showed, then was pushed off).
        <div data-wait className="mx-4 mt-4 h-[100svh] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" aria-label="Loading the week's games" />
      ) : (
      <>
      {/* Opened from one of its games: that game first (lane 6 part 63). A head-to-head pick'em's week is here either way: its race and its
          games were nowhere on its own page. */}
      {sportLeague && !singleGame && (pickemWeek ? <PickemWeek seasonId={seasonId} league={sportLeague} g={wg} words={show.words} on={onGame} /> : onGame && wg.you && <OnThisGame seasonId={seasonId} league={sportLeague} g={wg} event={onGame} />)}
      {week?.tone !== "out" && <WeekGames g={wg} words={show.words} sport={!!sportLeague} behind={week?.tone === "behind" || week?.tone === "early"} onOpen={(pid, n) => drill.open({ kind: "matchup", playerId: pid, episode: n })} />}
      {m.inPlace === "questions" && <InPlaceQuestions seasonId={seasonId} g={g} onPlayer={(_, name) => drill.open({ kind: "cast", name })} />}
      {m.inPlace === "twist" && twist?.next && <TwistChooser leagueId={g.leagueId} t={twist} words={show.words} />}
      {m.inPlace === "slots" && <SlotPicker g={g} seasonId={seasonId} />}
      {stage && g.you && g.from !== null && g.through >= g.from && (
        <p className="mx-4 mt-4 text-row" data-game-overall>
          <b className="font-semibold">Overall:</b> {ordinal(g.you.place)} of {g.players} · {totalWords(g, g.you)} <span className="text-muted-foreground">(both stages&apos; points add up)</span>
        </p>
      )}
      {/* Round 3: Again, the same game on what comes next, once it's over (offered, never made for you). */}
      {wg.over && !behindIt && wg.to !== null && <AgainRow show={show} g={wg} />}
      {/* One game between two: the card above is the whole of it, so no grid of one column. Round 3: nor a one-episode game once it's
          over (its card says how it ended). */}
      {/* Lane 6: a sport's season race week by week, yours white over the field, inside the season's card (sports/season-race.tsx). */}
      {/* Roto has no weeks: its table is the categories card's (lane 6 S4; the grid drew every week 0). */}
      {/* Lane 6 part 32: a sport's one-game game keeps its table at the final (the reveal's lead moving: the table reorders in place). */}
      {!(oneGame(wg) && wg.plays.kind === "result" && wg.players <= 2) && !(oneGame(wg) && wg.over && !sportLeague) && wg.categories?.by !== "roto" && !wg.squares && !heldSheet && <SeasonGrid one={!!sportLeague && oneGame(wg)} g={wg} m={wm} words={show.words} due={!!wmove?.due} drill={drill} held={heldWords} chart={sportLeague && !oneGame(wg) ? <SeasonRace wg={wg} words={show.words} /> : null} />}
      {heldSheet && <HeldSheet d={heldSheet} g={wg} />}
      {wg.bot && <AgainstTheBot g={wg} />}
      {(m.hero.lives || m.hero.notes.length > 0) && <Notes hero={m.hero} />}
      {wg.you && wg.you.team.length > 0 ? (
        <>
          <YourTeam held={!!heldWords} league={sportLeague} g={wg} words={show.words} onFace={(id) => drill.open({ kind: "cast", id })} onSheet={() => drill.open({ kind: "person", playerId: wg.you!.playerId, episode: null })} />
          {wg.castWeeks && (
            <div className="mx-4 mt-1" data-door-table>
              <Row title={`Everyone in this game · ${wg.cast.filter((c) => c.id in wg.castWeeks!.points).length}`} detail={wg.categories ? `Their stats each ${show.words.episode.toLowerCase()} in this game's categories, and who has them` : `Their points each ${show.words.episode.toLowerCase()} at this game's scoring, and who has them`} onClick={() => drill.open({ kind: "table" })} />
            </div>
          )}
        </>
      ) : (
        // A game in stages: you in the stage being played (a pool's picks, a sheet's answers), as any game of its kind shows you.
        wg.you && wg.plays.kind !== "staged" && !wg.squares && !behindIt && !heldSheet && <YouSection g={wg} m={wm} show={show} seasonId={seasonId} drill={drill} />
      )}
      </>
      )}
      <Label>How it plays</Label>
      {/* The game in a line ("All season · Draft 3, start 2 · Only 2 moments count"): what the title card said, the rules' gist. */}
      {m.title.line && !slateQ && !slatePending && (
        <p className="mx-4 -mt-1 mb-2.5 text-row font-semibold leading-snug" data-game-short>
          {sportLine(m.title.line, show.header?.sportsLeague ?? null, wg.last != null && wg.from === wg.last)}
        </p>
      )}
      {/* A rule that ends with a colon ("No draft, no team. Answer one question:") leads the rules after it in: a line of its own above
          the list, never a numbered item broken mid-sentence (the redesign map's plainly wrong 9). */}
      {ruleLead(m.rules) && (
        <p className="mx-4 mb-1.5 text-row leading-[1.45] text-foreground/90" data-game-rules-lead>
          <RuleText text={ruleLead(m.rules)!} league={show.header?.sportsLeague ?? null} points={wg.scoring} />
        </p>
      )}
      <ol className="mx-4 list-decimal pl-[18px] text-row leading-[1.45] text-foreground/90" data-game-rules>
        {m.rules.slice(ruleLead(m.rules) ? 1 : 0, ruleLead(m.rules) ? 4 : 3).map((r) => (
          <li key={r} className="mb-1.5 pl-1">
            <RuleText text={r} league={show.header?.sportsLeague ?? null} points={wg.scoring} />
          </li>
        ))}
      </ol>
      {m.rules.length > 3 && (
        <button type="button" data-door-rules onClick={() => drill.open({ kind: "rules" })} className="mx-4 inline-flex min-h-11 items-center gap-0.5 text-body-small font-semibold">
          All {m.rules.length} rules
          <ChevronRight className="size-4" aria-hidden />
        </button>
      )}
      </>
      )}
      </>
      )}
      {/* A sport's game with nobody else in it yet: Send it, as a show's has under its move (league-page.tsx). */}
      {show.header?.show.kind === "sport" && show.couch && !guest && !g.solo && !g.over && !g.archived && g.yourRole && g.table.filter((r) => !r.bot).length === 1 && (
        <div className="px-4 pb-6 pt-4">
          <SendGame couchId={show.couch.id} leagueId={g.leagueId} show={null} tone="optional" door />
        </div>
      )}
      {/* Your moves (dock.tsx), as the show's tabs have it: the move opens it on this game. */}
      {show.header && <MovesSheet show={show} seasonId={seasonId} />}
      {/* What's due in your other games, once this one's made (moves-run.tsx usePageRun), and the reminder's ask after the last. */}
      {show.header && show.header.show.kind !== "sport" && !show.readOnly && (
        <>
          <MovesRun show={show} />
          <PickHost show={show} seasonId={seasonId} />
          <ReplacementsPage show={show} seasonId={seasonId} leagueId={g.leagueId} back={nameAlone(g)} />
          <RemindSheet show={show} />
        </>
      )}
      <DrillSheets drill={drill} g={wg} wg={wg} runs={runs} show={show} seasonId={seasonId} rules={m.rules} />
      {/* The game's options (docs/design-round/settings-one-door.md): its ⋯, the one sign on its bar. Running it is a row here, first, for
          whoever does (it was a gear beside the ⋯); then Send it; leaving it, last and red, held. Where you are is the show's, on the show's ⋯. */}
      <OptionsSheet open={menu} onOpenChange={setMenu} name={oneMatchup ? oneTitle : called} line={oneMatchup ? titleKicker : [called !== m.title.name ? m.title.name : null, show.header?.show.name].filter(Boolean).join(" · ")} cover={art ? <ShowArt seasonId={`game-options-${g.leagueId}`} artUrl={art} name={g.name} bare className="size-full" /> : undefined}>
        <div data-game-menu>
          <Rows flat data="game">
            {manage && <ValueRow data="manage" icon={SlidersHorizontal} title="Settings" onClick={() => (setMenu(false), manage())} />}
            {/* A show's game: the one How to play its page's button opens, and Scoring beside it. A sport's keeps its rules. */}
            <ValueRow data="rules" icon={BookOpen} title={league ? "How to play" : "How it plays"} value={`${m.rules.length} rules`} onClick={() => (setMenu(false), drill.open(league ? { kind: "league-rules", waiverNote: waiverLine(waivers?.find((w) => w.leagueId === wg.leagueId), wg, when) } : { kind: "rules" }))} />
            {league && hasScoring(wg) && <ValueRow data="scoring" icon={ListOrdered} title="Scoring" onClick={() => (setMenu(false), scoring.openOn(wg))} />}
            {wg.you && !ballot && <ValueRow data="sheet" icon={ChartColumn} title={oneMatchup ? "Your picks" : "Your weeks"} onClick={() => (setMenu(false), drill.open({ kind: "person", playerId: wg.you!.playerId, episode: null }))} />}
          </Rows>
          {show.couch && !guest && !g.solo && !g.archived && !g.over && (
            <div className="mt-3 empty:hidden">
              <SendGame couchId={show.couch.id} leagueId={g.leagueId} show={null} tone="optional" door />
            </div>
          )}
          {(show.couch || guest) && g.yourRole && !g.solo && !g.archived && (
            <Rows flat data="leave" className="mt-3">
              <ActionRow
                leave
                data="leave-game"
                icon={LogOut}
                title={<span data-leave-game>Leave this game</span>}
                action={async () => {
                  await leave.ask();
                  setMenu(false);
                }}
              />
            </Rows>
          )}
        </div>
      </OptionsSheet>
      {ballot && show.couch && (
        <Sheet open={inviting} onOpenChange={setInviting} title={`Invite to ${nameAlone(g)}`} subtitle={show.header?.show.name}>
          <div data-invite-sheet className="pb-2">
            <SendGame couchId={show.couch.id} leagueId={g.leagueId} show={null} every />
            {/* (A party: whoever's here with no phone picks on this one.) */}
            <Btn wide data-no-phone className="mt-3" onClick={() => { setInviting(false); toHere(); }}>
              <UserPlus className="size-5" aria-hidden />
              Somebody here with no phone?
            </Btn>
          </div>
        </Sheet>
      )}
      {leave.sheet}
      {show.couch && <GameSettingsPage seasonId={seasonId} show={show} />}
    </div>
  );
}

/** The rules' first line when it introduces the rest ("... Answer one question:"), else null. */
function ruleLead(rules: string[]): string | null {
  return rules.length > 1 && /:\s*$/.test(rules[0]) ? rules[0] : null;
}

/** The join in place on a sports game's page (BACKLOG 558's JoinStart, `inPlace`), for someone on the couch playing none of it: the
 *  couch's games read says whether it's open to them; once they're in (or it's closed to newcomers, its line says why), it steps aside. */
function JoinHere({ couchId, leagueId }: { couchId: string; leagueId: string }) {
  const q = useCouchGames(couchId, true);
  const now = useNow();
  const jg = (q.data?.games ?? []).find((x) => x.leagueId === leagueId) ?? null;
  // A one-game sports game is joined before its kickoff only, as the Games sheet offers it (rule 2: picks close at the start).
  const begun = !!jg?.kickoff && Date.parse(jg.kickoff) <= now;
  if (!jg || jg.you?.playing || begun) return null;
  return (
    <section data-join-here={leagueId} className="relative mx-4 mt-2 rounded-[3px] bg-card px-3.5 py-3">
      <JoinStart door={couchId} game={jg} inPlace />
    </section>
  );
}
