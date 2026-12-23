"use client";

import { kindOf } from "@/lib/game/spans";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { nameCover, type NameCover } from "../ui/name-cover";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { Check, ChevronRight, Clock3, ExternalLink, Gamepad2, Send, SlidersHorizontal, X } from "lucide-react";
import { behind, clockAtMoment, live, momentAtClock, momentAtHalf, momentOf, pause, playMoment, resume, setTo, startAt, type GameClock } from "@/lib/sports/clock";
import { sportOf } from "@/lib/sports";
import { fullLines } from "@/lib/sports/full-lines";
import { BEHIND_EVERY_MS, EVERY_MS, LiveGame } from "@/lib/sports/live";
import { liveNflClock, nflSeconds } from "@/lib/sports/nfl-clock";
import { estimateNbaClock, nbaSeconds } from "@/lib/sports/nba-clock";
import { TeamSport, type GameState, type Play, type Stats } from "@/lib/sports/sport";
import { useYourTeams, useCouchGames, useGameQuestions, useGamesQuestions, profileApi, redditWindow, useAfterProfile, useProfile, useCurrentCouch, useEpisodeGames, useHome, useLeagueRoom, useMySportsGames, useRedditGame, useRedditPick, useRoomActions, useGamesAt, useSeasonsGames, useSetRecording, useSportsRecordings, useTeamSchedule } from "../data";
import type { RedditComment } from "@/lib/server/reddit";
import type { MatchupCouchGame, ThreadInUse } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Layer } from "../ui/live-layer";
import { Avatar } from "../ui/bars";
import { ChatFilterPanel, ChatPane, CouchPlate, FilterSwitch, MyBubble, RedditChatLine, RedditPaceRow, RedditThreads, Seam, useRedditPace, type RedditPaceValue, useChatScroll, useRedditOff, useStopLayout, useStops } from "../ui/live-chat";
import { FoldButton, FoldCard, FoldGroup, FoldMark, JustNow, gameMark, useFolds, type FoldChange, type FoldLineProps } from "../ui/fold";
import { useWakeLock } from "../ui/keep-awake";
import { usePushedPage } from "../ui/page";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { TeamMark } from "./parts";
import { Face } from "../show/parts";
import { SpotStrip, type FieldState, type Side } from "./live-strip";
import { clockSecs, countsDown, elapsedClock, gameTimeAt, mmss, periodSeconds, scoringOf, tvSeconds, whenOf } from "./play-words";
import { FootballLog } from "./play-log";
import { readLeft, useLeftPlaces, writeLeft, type Left } from "./place";
import { AWAY_MS, Recap, WatchFrom, WelcomeBack } from "./watch-from";
import { espn } from "@/lib/sports/direct";
import { startMoment, viewAtMoment } from "@/lib/sports/moment-read";
import { REDDIT_DELAY, redditDelay } from "@/lib/sports/reddit-delay";
import { CallCard, CallTally, useGameCalls } from "./call-card";
import { tableOf, topOf, type NightRow } from "@/lib/sports/call-points";
import { PlayersCard, playersLine, usePlayersNow } from "./live-players";
import { MidChip, MidPlate, MidRow, midRowOn } from "./midgame/midgame";
import { NightTable, Tray } from "./midgame/parts";
import { midAnswers, nightOf, pointOf, useMidgame, type Midgame } from "./midgame/use-midgame";
import { rowsShown } from "@/lib/game/people-named";
import { SkipDots } from "../ui/parts";
import { WeekHere } from "./week-here";
import { slateQuestion } from "./slate";
import { dayOf } from "@/lib/sports/hide";
import { SquaresBoard } from "./squares";
import { openMakeGame } from "./make-open";
import { periodOf } from "./scorebug";
import { noteSeen, showScore, useHideSports, useHideSportsKnown, useNow, useShownScores } from "./scores";
import { LiveTabs, WatchStats } from "./watch-stats";
import { EndStrip, Stage } from "./end-strip";
import { useMe } from "../session";
import { GameChips, lensOf, useLens, YoursPanel } from "../show/watch-overview";
import { useMatchupModel } from "./matchup/model";
import { sideAhead, tableAtMoment } from "@/lib/sports/moment-table";
import { catsLead, matchHere, matchLead, matchNow, recordStarts, recordWords, stakeWords, tallyWords, weekRace, weeksSeason } from "@/lib/sports/game-glance";
import { glanceCats, nowFor, weekFor } from "@/lib/sports/categories-view";
import { CategoryStrip, RotoStrip, rotoMine } from "./categories";
import { atYourMoment, bankSaid, betAnswers, momentGames, momentRace, momentShare, reachedAt, callAnswers, gameAnswers, gameKicker, lineAt, holdingsOf, namedAnswers, namedOf, namedWords, pickedSides, sheetAnswers, SportsYoursRow, squaresMoment, squaresWords, teamAnswers, useSeenFinals, useHeldInWeek, weekHeld, weekEnded, useYourMatchupGames, yourNights, YoursLoading, type Answer, type AtMoment } from "./watch-yours";
import { leadLine } from "@/lib/sports/box-words";
import { castName } from "../show/moves";
import { StartWord } from "@/lib/sports/make-game";
import { headerWords } from "@/lib/sports/watch-header";
import { subredditOf } from "@/lib/sports/subreddits";
import { LabChat, LabTidy, useWatchLab, type LabItem } from "../dev/watch-lab/chat";

// A sport's live view (docs/PLAN-live-view.md slice 1; the design: Round 2m, .impeccable/mocks/casual-r2g/sports.part.js, decisions.md
// 2026-11-28 "Sports during a live game"): the same live view as a show's, with the game as its clock. Across the top the score and
// where the game is; under it the game so far, each score a pin, and the sport's strip (live-strip.tsx: the field, the diamond,
// the court, the rink). Then the split (the user, 2026-11-29; .impeccable/mocks/live-split/index.html): on top, 60%, your games
// on this game as cards you swipe (each one's table, scored live by the server: sports/live-lines.ts) and every play, newest
// first; below, 40%, one chat, the couch's messages on their plates with Reddit's game threads between them, all held to your
// moment, and the chat's input with its filter and the game's live calls (disabled until A15). Results arrive by themselves.
// Watching later and syncing (slice 2): a game hidden from you runs on your own clock, chosen first (from the start, catch me up
// then live, or set where you are); syncing matches your screen, never the score. Coming to it late or after (BACKLOG 306,
// watch-from.tsx): with no clock of yours on the game yet, it opens held on Watch from (the game clock up front, set to the start);
// back 15 minutes or more after leaving it with the clock running, Welcome back; at the end, the recap.

const noop = () => () => {};
/** The overview's chips' changes: none yet for a sport (a show's rise out of its chip reads its results: watch-overview.tsx). */
const NO_CHANGES: Record<string, never> = {};

/** The watch along keeps the screen on for as long as you're watching (the user, 2026-12-21: "on the watch along the screen is
 *  always on"), as a show's does (show/watch-along.tsx): live, on your own clock, paused, or choosing where to start. */
const WATCHING = { maxMs: Infinity };
/** Once the game's over for you, half an hour more (the recap, the post-game thread), then the phone sleeps as usual. */
const AFTER = { maxMs: 30 * 60_000 };

/** Opening a game's live view from anywhere (over the page you're on; Back closes it). */
export function useOpenSportLive() {
  const page = usePushedPage("live", ["league", "event", "go"]);
  // `live`: straight in, live, when you've no clock of yours on it yet (a call to answer now: BACKLOG 308); never for a held score.
  return (league: string, event: string, o: { live?: boolean } = {}) => page.showWith({ league, event, ...(o.live ? { go: "live" } : {}) });
}

/** The live view, over any page while `?page=live&league=&event=` (mounted once, in the app's frame beside SportsSheets). */
export function SportLivePage() {
  const page = usePushedPage("live", ["league", "event", "go"]);
  const params = useSearchParams();
  const league = params.get("league");
  const event = params.get("event");
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  if (!mounted || !page.open || !league || !event) return null;
  return createPortal(<SportLive key={`${league}:${event}`} league={league} event={event} goLive={params.get("go") === "live"} onClose={page.close} />, document.body);
}

/**
 * A sports season's Watch along (its Tonight's card and rows open the show's watch along, show/watch-along.tsx, which hands a sport
 * here): the episode's game, live. A league's slate is several games: the one that started last, else the first to start.
 */
export function SportLiveForEpisode({ seasonId, episode, onClose }: { seasonId: string; episode: number; onClose: () => void }) {
  const games = useEpisodeGames(seasonId, episode).data?.games;
  const [now] = useState(() => Date.now());
  if (!games) {
    return (
      <Layer label="Live">
        <div aria-busy className="m-4 h-40 animate-pulse rounded-[12px] bg-card" />
      </Layer>
    );
  }
  const begun = games.filter((g) => g.startsAt && Date.parse(g.startsAt) <= now);
  const g = begun[begun.length - 1] ?? games[0];
  if (!g) {
    return (
      <Layer label="Live">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-row text-muted-foreground">No game to watch along with here.</p>
          <button type="button" onClick={onClose} className="h-11 rounded-[4px] px-4 font-bold outline-1 -outline-offset-1 outline-border">
            Back
          </button>
        </div>
      </Layer>
    );
  }
  return <SportLive key={`${g.league}:${g.event}`} league={g.league} event={g.event} onClose={onClose} />;
}

/** The game on the phone: ESPN's summary through our proxy (live-proxy.ts), asked every 15 s while the screen's visible; from ESPN
 *  itself while it refuses the server (direct.ts). */
export function useLiveGame(league: string, event: string): LiveGame | null {
  // A small store over the poller: each answer moves its version, and the view draws again.
  const [hub] = useState(() => {
    const listeners = new Set<() => void>();
    let version = 0;
    const sport = sportOf(league);
    const game =
      sport instanceof TeamSport
        ? new LiveGame({ sport, league, event, fetch: espn.live, visible: () => document.visibilityState === "visible", onChange: () => (version++, listeners.forEach((l) => l())) })
        : null;
    return {
      game,
      subscribe: (l: () => void) => (listeners.add(l), () => void listeners.delete(l)),
      version: () => version,
    };
  });
  useSyncExternalStore(hub.subscribe, hub.version, hub.version);
  const game = hub.game;
  useEffect(() => {
    if (!game) return;
    const seen = () => game.visibilityChanged();
    game.start();
    document.addEventListener("visibilitychange", seen);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      game.stop();
    };
  }, [game]);
  return game;
}

/** The sides as the top and the feed draw them: name, code and colour (the colours from its schedule: a summary has none). */
export function useSides(league: string, game: LiveGame | null): Side[] {
  const teams = game?.teams ?? [];
  const home = teams.find((t) => t.home) ?? teams[1] ?? null;
  const sched = useTeamSchedule(home ? league : null, home?.id ?? null).data;
  const colours = new Map<string, string | null>();
  if (sched) {
    colours.set(sched.team.id, sched.team.color ?? null);
    const g = sched.games.find((x) => x.id === game?.event);
    if (g?.opponent) colours.set(g.opponent.id, g.opponent.color ?? null);
  }
  // Away first, home second, as a guide reads "Broncos at Steelers".
  return [...teams]
    .sort((a, b) => Number(!!a.home) - Number(!!b.home))
    .map((t) => ({
      id: t.id,
      name: t.name,
      short: t.name.split(" ").slice(-1)[0] ?? t.name,
      abbr: t.abbreviation,
      color: colours.get(t.id) ?? null,
      home: !!t.home,
    }));
}

/** How far through regulation a play is (0 to 1; overtime past 1 is drawn at the end). */
function progressOf(sportId: string, regulation: number, plays: Play[], p: Play): number {
  const span = Math.max(regulation, p.period);
  if (p.half) return Math.min(1, (p.period - 1 + (p.half === "bottom" ? 0.5 : 0) + 0.25) / span);
  const secs = (c: string | null) => {
    const m = /^(\d+):(\d+)/.exec(c ?? "");
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const here = plays.filter((x) => x.period === p.period).map((x) => secs(x.clock)).filter((x): x is number => x != null);
  const at = secs(p.clock);
  if (at == null || !here.length) return Math.min(1, (p.period - 0.5) / span);
  // A clock that runs down (football, basketball) starts at the period's length; one that runs up (hockey, soccer) ends at it.
  const down = here[0] >= here[here.length - 1];
  const length = down ? Math.max(...here) : ({ hockey: 1200, soccer: 2700 } as Record<string, number>)[sportId] ?? Math.max(...here);
  const within = length ? (down ? (length - at) / length : at / length) : 0.5;
  return Math.min(1, (p.period - 1 + Math.max(0, Math.min(1, within))) / span);
}

/** Leagues whose clock is estimated live between ESPN's answers. The NFL's waits for the snapped play and holds through breaks
 *  (nfl-clock.ts liveNflClock: on Raiders-Browns' recorded feed, ESPN's next value a median 7 s from it, ESPN's frozen clock 29 s).
 *  The NBA's stays off: it runs on from every change, as the NFL's first try did, which jumped back up on most plays (BACKLOG 296). */
const ESTIMATED = new Set<string>(["football/nfl"]);

/** The last estimate shown for a game, at ESPN's clock it ran from: it never ticks back up until ESPN's clock changes (a play that
 *  turns out to have stopped it holds where it is). Kept per game, outside React: the same now always gives the same or less. */
const shownClock = new Map<string, { key: string; s: number }>();

/** The game clock live between ESPN's answers: from ESPN's clock at its last answer, run on while it runs. The last minute of a
 *  basketball quarter in tenths, as TV shows it. */
function clockEstimate(league: string, sit: { clock: string | null; period: number | null }, last: Play | null, game: LiveGame, now: number): string | null {
  if (!ESTIMATED.has(league)) return null;
  const nfl = league === "football/nfl";
  const secsOf = nfl ? nflSeconds : nbaSeconds;
  const at = secsOf(sit.clock);
  if (at == null || sit.period == null || game.asOf == null) return null;
  let s: number;
  if (nfl) {
    // ESPN's newest play (live, the list's last), with its quarter and when it came in.
    const newest = game.plays[game.plays.length - 1] ?? null;
    const newestClock = newest ? secsOf(newest.clock) : null;
    s = liveNflClock(
      { clock: at, changedAt: game.clockSince ?? game.asOf, quarter: sit.period, play: newest && newestClock != null ? { text: newest.text, clock: newestClock, quarter: newest.period } : null, playSince: game.playSince },
      now,
    );
    const key = game.event;
    const was = shownClock.get(key);
    const held = `${sit.period}|${at}`;
    if (was && was.key === held && s > was.s) s = was.s;
    shownClock.set(key, { key: held, s });
  } else {
    const lastAt = last ? playMoment(last) : null;
    const lastClock = last ? secsOf(last.clock) : null;
    // From when ESPN's clock last changed (it may be seconds old by the answer that brought it).
    s = estimateNbaClock({ clock: at, at: game.clockSince ?? game.asOf, quarter: sit.period, play: last && lastAt != null && lastClock != null ? { text: last.text, clock: lastClock, at: lastAt } : null }, now);
  }
  return !nfl && s < 60 ? s.toFixed(1) : mmss(Math.ceil(s));
}

/** The clock on your screen at your moment ("Q3 6:30"): clock.ts clockAtMoment, in the last play's period. */
function screenClock(league: string, plays: Play[], last: Play, at: number): string | null {
  const s = clockAtMoment(plays, at);
  if (s == null) return null;
  const { short } = periodOf(league, last.period, false, null);
  return `${short} ${mmss(elapsedClock(league) ? tvSeconds(last.period, s) : s)}`;
}

/** Someone's own clock on a game, kept on this phone for the game (a convenience: the start sheet asks again without it). */
export const clockKey = (league: string, event: string) => `gys-sport-clock:${league}:${event}`;
export function readClock(key: string): GameClock | null {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null") as GameClock | null;
    return v && (v.mode === "live" || v.mode === "synced") ? v : null;
  } catch {
    return null;
  }
}
function writeClock(key: string, c: GameClock | null) {
  try {
    if (c) localStorage.setItem(key, JSON.stringify(c));
    else localStorage.removeItem(key);
  } catch {
    // A private window: the clock lasts the visit.
  }
}

/** Where you are in a game, to keep as you leave it (place.ts): your moment (live, the last play you'd seen) and its words ("Q2 0:00",
 *  "the half"); nothing to keep before the game's begun or once you've reached its end. */
function leftOf(league: string, game: LiveGame, clock: GameClock, wall: number): Omit<Left, "wall"> | null {
  if (game.status === "pre") return null;
  const m = clock.mode === "live" ? Infinity : momentOf(clock, wall);
  const last = game.stateAt(m).last;
  const ahead = game.plays.some((p) => !p.final && (playMoment(p) ?? Infinity) > m);
  if ((game.final || game.status === "post") && !ahead) return null;
  const moment = clock.mode === "live" ? (last ? playMoment(last) : null) : m;
  const half = game.sport.periods.regulation % 2 === 0 ? game.sport.periods.regulation / 2 : null;
  const shown = clock.mode === "synced" && last && !last.half ? (screenClock(league, game.plays, last, m) ?? whenOf(league, last)) : last ? whenOf(league, last) : null;
  const words = shown && last && last.period === half && / 0:00$/.test(shown) && !elapsedClock(league) ? "the half" : shown;
  return { moment, words, mode: clock.mode === "live" ? "live" : "synced", running: clock.mode === "live" || (clock.mode === "synced" && clock.running) };
}

/** Back after a while away with the clock left running: where you left it, which Welcome back holds the game under until you say; else null. */
function awayOn(event: string, clock: GameClock | null): { ms: number; left: Left } | null {
  const was = readLeft(event);
  if (!was || !clock || was.moment == null || !was.running) return null;
  const runs = clock.mode === "live" || (clock.mode === "synced" && clock.running);
  return runs && Date.now() - was.wall >= AWAY_MS ? { ms: Date.now() - was.wall, left: was } : null;
}

const halfName = (inning: number, half: "top" | "bottom") => `${half === "top" ? "Top" : "Bottom"} ${ordinalOf(inning)}`;

function SportLive({ league, event, goLive: openLive = false, onClose }: { league: string; event: string; goLive?: boolean; onClose: () => void }) {
  const game = useLiveGame(league, event);
  // A week's finals you've seen (its tally at your moment: momentShare).
  const seenOf = useSeenFinals();
  const heldIn = useHeldInWeek();
  const sides = useSides(league, game);
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  // Every play by default (the user, 2026-11-29); Just the scores narrows it.
  const [all, setAll] = useState(true);
  // Plays · Stats (stats-panel-intent.md, section 6): Plays first every time the view opens; the one you pick kept for the visit.
  const [tab, setTab] = useState<"plays" | "stats">("plays");
  // BACKLOG 566: your pick's white rule on the Stats tab's team doors (your games' one pick on this game, as a side), and a call
  // waiting on you said on Plays while you're on Stats (the couch's calls, the same read Your games makes).
  const yourPick = (useMySportsGames().data?.games ?? []).find((g) => g.league === league && g.event === event)?.pick ?? null;
  const yourSide = yourPick ? (sides.find((s) => [s.id, s.name, s.short, s.abbr].includes(yourPick))?.id ?? null) : null;
  const dueCalls = useGameCalls(couch?.id ?? null, league, event, false, null);
  // View team stats, kept open across Plays and Stats for the visit (Intent section 5).
  const statsFold = useState(false);
  const [sync, setSync] = useState(false);
  // What the football field tells the score bar: who has the ball, a side flagged, the score until the ball lands (live-strip.tsx).
  const [field, setField] = useState<FieldState | null>(null);
  // Watching it later (decisions.md 2026-11-28): a game whose score is hidden from you (watching it as if live, or Sports scores
  // hidden) runs on your own clock, chosen first; anyone else is live, and can set their clock if their stream is behind.
  const recordings = useSportsRecordings().data?.recordings;
  const recording = !!recordings?.some((r) => r.game === event);
  const setRecording = useSetRecording();
  const hideAll = useHideSports();
  const shownSet = useShownScores();
  const hidden = recording || (hideAll && !shownSet.has(event));
  const key = clockKey(league, event);
  // Opened to answer a call (BACKLOG 308: the game's Calls row, the score not held): live, unless you've a clock of your own on it.
  const [kept, setKept] = useState<GameClock | null>(() => readClock(key) ?? (openLive && !hidden ? live() : null));
  // The split as the overview's stops (docs/design-round/wa-overview-shape.md): compact, the reference (the whole overview, the
  // default) or open; kept per person on this phone for sports. A door (the bar's Plays and Stats, the row's door, a call) widens it
  // for one look.
  const sp = useStops("sport", useMe().id ?? null);
  const widen = sp.widen;
  // The overview: your games and calls on this matchup (the matchup screen's model), the chosen chip kept per game on this phone; the
  // pinned overview and its row, measured for the stops; the part a door opened.
  const read = useMatchupModel(league, event);
  // A call made on the game is one of the Calls, never a game's chip of its own ("Call · Chiefs' next drive", "Nothing scored yet"), nor
  // its side a pick of who wins.
  const model = useMemo(() => ({ ...read, games: read.games.filter((g) => g.join.call === undefined) }), [read]);
  const [lensKept, setLens] = useLens(`${league}:${event}`);
  const topRef = useRef<HTMLDivElement>(null);
  const overRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const [deep, setDeep] = useState<{ part: "plays" | "stats"; focus: string | null } | null>(null);
  /** A part of the top brought into view just under the pinned overview, once a door's widening has laid out: the first of `sels`
   *  there is, else the game's part. */
  const tailRef = useRef<HTMLDivElement>(null);
  const scrollUnder = useCallback((sels: string[]) => {
    const to = (smooth: boolean) => {
      const t = topRef.current;
      if (!t) return;
      const el = sels.map((x) => t.querySelector<HTMLElement>(x)).find(Boolean) ?? t.querySelector<HTMLElement>("[data-wa-part]");
      if (!el) return;
      const top = Math.max(0, el.getBoundingClientRect().top - t.getBoundingClientRect().top + t.scrollTop - (overRef.current?.offsetHeight ?? 0) - 6);
      if (!smooth && Math.abs(top - t.scrollTop) < 8) return;
      // A card near the end can't scroll up to the overview, which left the card above it cut under the overview (lane 6 part 26: the
      // door's "7 games" sliced through): room after the last card lets it reach.
      const tail = tailRef.current;
      if (tail) tail.style.height = `${Math.max(0, top - (t.scrollHeight - tail.offsetHeight - t.clientHeight))}px`;
      t.scrollTo({ top, behavior: smooth && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto" });
    };
    // Once the tab's switched and the cards above have settled (at 60 ms they moved the card 130 px after the measure: part 26), and
    // again in case they hadn't.
    window.setTimeout(() => to(true), 320);
    window.setTimeout(() => to(false), 900);
  }, []);
  // Out of the look, the room goes.
  useEffect(() => {
    if (!deep && tailRef.current) tailRef.current.style.height = "0px";
  }, [deep]);
  // A call's line in the chat brings its card in the top into view (348 e: one card to answer, the top's; YourGames opens it): the
  // split opened for the look, then the card scrolled to under the overview.
  useEffect(() => {
    const show = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      // A call's card lives in Plays: the one thing that switches the tab, and the person asked for it.
      setTab("plays");
      widen(0.8);
      scrollUnder([`[data-strip-call="${CSS.escape(id)}"]`]);
    };
    window.addEventListener(SHOW_CALL, show);
    return () => window.removeEventListener(SHOW_CALL, show);
  }, [widen, scrollUnder]);
  // No clock of yours on the game yet: Watch from, held (BACKLOG 306, the user's answer 3: a game that's on too, the first time in).
  // A game that hasn't begun has nothing to hold.
  const clock: GameClock | null = kept ?? (game?.status === "pre" ? live() : null);
  // The same games for the door's cards (the chips' list: every game of yours this game counts in, the calls aside).
  const matchupGames = model.games.filter((g) => g.you.playing && g.kind !== "call" && g.kind !== "rivalry").map((g) => ({ leagueId: g.leagueId, seasonId: g.seasonId, episode: g.episode, pick: g.you.pick, named: g.named, counted: g.counted ?? null, matchup: g }));
  // The score held for you here (hidden, or watching it as if live): Go live and Skip to the end ask first.
  // Its start: ESPN's, else its first play's (a summary without a date still says when it began).
  const startedAt = game?.startsAt ?? game?.plays.map(playMoment).find((x): x is number => x != null) ?? null;
  // Held here only by the hold (holding on and not shown, or watching it as if live): with holding off a final you haven't seen
  // opens at its end like any other (the user, 2026-12-20: "yes, show finished games too when holding is off").
  const heldAsk = hidden;
  // Back after a while away with the clock running (BACKLOG 306): held under Welcome back until you say. Read as the view opens
  // (the app opened again on it) and as the page comes back (below).
  const [away, setAway] = useState(() => awayOn(event, readClock(key)));
  // Where you'd got to when you skipped to the end (the recap's "You stopped here").
  const [stoppedAt, setStoppedAt] = useState<number | null>(null);
  // Nothing ticks but your own clock while it runs (the game's own clock stops and starts; a play arrives at its broadcast gap).
  const [now, setNow] = useState(() => Date.now());
  // Behind live on your own clock (lane 6 part 43), the moment of the last play you've reached (before the first, the start): a
  // categories game's week is read there, asked again as each play reaches you, never each tick.
  const reached = clock?.mode === "synced" && game ? reachedAt(game.plays, momentOf(clock, now), game.startsAt ?? null) : null;
  // Your games on this matchup with your place in each (the overview's chips); behind live, their tables wait for your moment.
  const yourGamesLive = useYourMatchupGames(model, clock?.mode === "synced", clock?.mode === "live" && game?.status === "in", { at: reached, event });
  const setClock = (c: GameClock | null) => {
    // The clock and the time it's read at move together: a clock set at a newer time than the last tick would read as earlier.
    setNow(Date.now());
    setKept(c);
    writeClock(key, c);
  };
  // The NFL's and NBA's clock, live, runs on between ESPN's updates (nfl-clock.ts, nba-clock.ts): a tick a second while it's on.
  const estimated = ESTIMATED.has(league) && clock?.mode === "live" && game?.status === "in";
  const running = (clock?.mode === "synced" && clock.running) || estimated;
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    // Back in the app (the user, 2026-11-29: "when I leave the PWA app and come back it's still synced as if I didn't pause"):
    // your clock ran on in real time while you were away (kept on this phone: clockKey), so it's read again at once.
    const back = () => document.visibilityState === "visible" && setNow(Date.now());
    document.addEventListener("visibilitychange", back);
    document.addEventListener("resume", back);
    window.addEventListener("pageshow", back);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", back);
      document.removeEventListener("resume", back);
      window.removeEventListener("pageshow", back);
    };
  }, [running]);
  // Your account's clock arriving after the view opened (place.ts usePlacesSync: a new phone opened straight to the watch along) is
  // taken up while you hold none here, so the view resumes where your other phone left off instead of asking Watch from; left a while ago
  // with it running, under Welcome back, as on that phone (it had run on to the end by itself and told the whole game).
  const places = useLeftPlaces();
  const [placesSeen, setPlacesSeen] = useState(places);
  if (places !== placesSeen) {
    setPlacesSeen(places);
    const c = kept ? null : readClock(key);
    if (c) {
      setKept(c);
      setAway(awayOn(event, c));
    }
  }
  // You've had its end here: going back to a moment of it (the recap's lines) is seeing it again, and hides nothing.
  const sawEnd = useRef(false);
  // Where you are, kept as you leave (place.ts): the page hidden or closed, and every 15 s while it's up. Coming back to it, the time
  // you were away is read before anything newer is drawn. Only a clock you hold (`kept`): the stand-in live clock of a game still read
  // as to come is nobody's place, and remembering it forgot your account's place, then saved you as live (the NBA live test's repro
  // of the NFL lane's bug: a new phone, the watch along by its link). And not under Welcome back: you're where you left it till you say
  // (lane 6 part 65: the clock had run on past the end meanwhile, so opening it told your pages and the bell you'd seen it all).
  useEffect(() => {
    if (!game || !clock || !kept || away) return;
    const remember = (hiding = false) => {
      if (!hiding && document.visibilityState !== "visible") return;
      // A game still read as to come (its first read, before the live one) is no reason to forget where you are.
      if (game.status === "pre") return;
      const v = leftOf(league, game, clock, Date.now());
      writeLeft(event, v ? { ...v, wall: Date.now() } : null, { league, flush: hiding, again: sawEnd.current });
    };
    // Gone a while, whatever wakes the page first (it's shown again, the 15 s, it's closed, this effect's own end as Welcome back comes up):
    // your place stays as you left it.
    const look = (hiding = false) => {
      const gone = awayOn(event, clock);
      if (!gone) return remember(hiding);
      if (!hiding && document.visibilityState === "visible") setAway(gone);
    };
    const onVis = () => look(document.visibilityState === "hidden");
    const onHide = () => look(true);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pageshow", onVis);
    window.addEventListener("pagehide", onHide);
    remember();
    const t = window.setInterval(() => look(), 15_000);
    return () => {
      look(true);
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pageshow", onVis);
      window.removeEventListener("pagehide", onHide);
    };
  }, [game, clock, kept, away, league, event]);
  // Watching it live here is seeing it (its final shows when it ends, as the strip and the cards do).
  const known = useHideSportsKnown();
  const liveHere = !!game && game.status !== "pre" && clock?.mode === "live" && !away && !heldAsk;
  useEffect(() => {
    if (known && liveHere) noteSeen(event);
  }, [known, liveHere, event]);
  // Watched to the end on your own clock: its score is yours now everywhere (it was "I've watched it"; reaching the end is having
  // watched it), and nothing's kept to come back to.
  const endedOnClock = !!game && !away && clock?.mode === "synced" && (game.final || game.status === "post") && game.plays.every((p) => p.final || (playMoment(p) ?? -Infinity) <= momentOf(clock, now));
  useEffect(() => {
    // (Not on a tick that comes in before the page knows it was away.)
    if (!endedOnClock || awayOn(event, clock)) return;
    // Watched to its end, so nothing's asked first: a game of yours at your own pace counts it as watched too. Asking went out ahead of telling the
    // server, and the app closed just then never told it.
    void showScore(event, league, { asked: true, lockIn: true });
    if (recording) void setRecording(event, league, false);
    writeLeft(event, null, { league });
  }, [endedOnClock, clock, event, league, recording, setRecording]);
  // The screen stays on (WATCHING, AFTER): one hold until the game's over at your moment, then the shorter one.
  const overForYou = endedOnClock || (!!game && clock?.mode === "live" && (game.final || game.status === "post"));
  useEffect(() => {
    if (overForYou && !away) sawEnd.current = true;
  }, [overForYou, away]);
  useWakeLock(!overForYou, WATCHING);
  useWakeLock(overForYou, AFTER);
  // What's waiting in it, counted on Watch from (never shown).
  const room = useLeagueRoom(league, couch?.id ?? null).data;
  const myGames = (useMySportsGames(!clock).data?.games ?? []).filter((g) => g.league === league && g.event === event).length;
  const text = useRedditText();
  // How often the game's asked for (the user, 2026-11-29: "We can be much more frequent"): every 5 s live or nearly; a few minutes
  // behind, every play up to your moment is here already, so every 30 s.
  const slow = clock?.mode === "synced" && (behind(clock, now) ?? 0) > 2 * 60_000;
  useEffect(() => {
    game?.pace(slow ? BEHIND_EVERY_MS : EVERY_MS);
  }, [game, slow]);
  // Baseball: the half-inning you're waiting on, its first pitch a tap at the thumb.
  const [waitHalf, setWaitHalf] = useState<{ inning: number; half: "top" | "bottom" } | null>(null);
  // Reddit's game threads (slices 3-4): the teams' subreddits' threads, brought into the chat a comment at a time. Behind live,
  // the kept copy around your moment (whole minutes); live, the newest.
  const win = clock?.mode === "synced" ? redditWindow(momentOf(clock, now)) : null;
  const reddit = useRedditGame(league, sides.map((x) => x.abbr ?? "").filter(Boolean), sides.map((x) => x.short), game?.startsAt ? new Date(game.startsAt).toISOString() : null, !!game, win).data;
  const m = !clock ? -Infinity : clock.mode === "live" ? Infinity : momentOf(clock, now);
  // The calls that come up by themselves, and the couch's own beside them (midgame/use-midgame.ts).
  const mid = useMidgame({ league, event, game, sides, moment: away ? -Infinity : m, seen: places[event]?.seen ?? 0, now, over: endedOnClock || (!!game && clock?.mode === "live" && (game.final || game.status === "post")), drawing: !!field?.hold, paused: sync || !!away, couchId: couch?.id ?? null, meId: read.meId || null, matchup: read.matchup, made: dueCalls });
  if (!game) {
    return (
      <Layer label="Live">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-row text-muted-foreground">This sport doesn&rsquo;t have a live view yet.</p>
          <button type="button" onClick={onClose} className="h-11 rounded-[4px] px-4 font-bold outline-1 -outline-offset-1 outline-border">
            Back
          </button>
        </div>
      </Layer>
    );
  }
  const seenPlays = game.plays.filter((p) => {
    const t = playMoment(p);
    return t == null ? m === Infinity : t <= m;
  });
  const st: GameState = game.stateAt(m === -Infinity ? 0 : m);
  const last = clock ? st.last : null;
  const started = game.status !== "pre";
  const left = game.plays.filter((p) => !p.final).length - seenPlays.filter((p) => !p.final).length;
  const atEnd = (game.final || game.status === "post") && !!clock && left <= 0;
  const behindMs = clock ? (behind(clock, now) ?? 0) : 0;
  const sit = clock?.mode === "live" ? game.situation : null;
  // Live, the score is ESPN's scoreboard's (it's a play or so ahead of its list of plays); on your own clock, the plays' up to you.
  const score = sit?.status === "in" ? { ...st.score, ...sit.scores } : st.score;
  // The game at your moment, as your answers read it (the chips, the door's picks).
  const at: AtMoment = {
    sides,
    score,
    plays: seenPlays,
    lines: fullLines(league, st.lines),
    started: started && (clock?.mode === "live" || seenPlays.some((p) => !p.final)),
    over: atEnd,
    period: sit?.status === "in" && sit.period != null ? sit.period : (last?.period ?? null),
    halftime: !!sit?.half,
  };
  // Your calls here at your moment, from before the game and during it: the Calls row's chips, its door's card (YourGames) and the
  // recap's read the same answers, and the chip and "Calls tonight" the same count (call-view.ts countOf).
  const yourCalls = [...callAnswers(model, at), ...midAnswers(mid.list, sides, league, mid.points)];
  const table = tableOf(mid.list.filter((x) => x.item.play).map(pointOf), [...yourNights(model, at), ...mid.list.filter((x) => !x.item.play).map(nightOf)]);
  /** The night's table is by points once anyone's bet some and you play with them; else by right calls, whoever has any settled. */
  const byPoints = mid.points && table.some((r) => r.bank != null);
  const night: NightRow[] = byPoints ? table : table.filter((r) => r.of > 0).sort((a, b) => b.right - a.right || Number(b.you) - Number(a.you));
  const you = table.find((r) => r.you) ?? null;
  // Behind live, the clock on your screen (running between plays toward the next one); live, the last play's.
  const synced = clock?.mode === "synced" && !!last && !last.half ? (screenClock(league, game.plays, last, m) ?? whenOf(league, last)) : null;
  // At the half on your own clock (the end of the half's last period, its clock at 0:00): Halftime, as live says it.
  const halfAt = game.sport.periods.regulation % 2 === 0 ? game.sport.periods.regulation / 2 : null;
  // Live: ESPN's own game clock (its scoreboard runs ahead of the last play's time, as its score does).
  const liveClock = sit?.status === "in" && sit.period != null && sit.clock ? `${periodOf(league, sit.period, false, null).short} ${clockEstimate(league, sit, last, game, now) ?? sit.clock}` : null;
  // On with no plays in and no clock to say (baseball: lane 6 part 41 read "Starting" in the 5th inning), ESPN's own words ("Top 5th").
  const here = !last ? (liveClock ?? (sit?.status === "in" ? sit.detail : null)) : synced ? (last.period === halfAt && / 0:00$/.test(synced) && !elapsedClock(league) ? "Halftime" : synced) : (liveClock ?? whenOf(league, last));
  const over = game.final || game.status === "post";
  // The header's two words (where the game is, what your clock is doing): one rule in watch-header.ts. Nothing said until ESPN's first
  // answer is in (a game on would read "Starts soon" for a moment); before the start, the start in the sport's word, never "Live".
  const { where, state: stateWord } = headerWords({
    league,
    clock,
    awayMs: away ? away.ms : null,
    asked: game.asOf != null,
    started,
    over,
    atEnd,
    startsAt: game.startsAt ? new Date(game.startsAt).toISOString() : null,
    half: !!sit?.half,
    here,
    behindMs,
  });
  const reg = game.sport.periods.regulation;
  const sportId = league.split("/")[0];
  const baseball = sportId === "baseball";
  const scores = scoringOf(seenPlays, sides.map((s) => s.id));
  const bar = away ? 0 : last && !atEnd ? progressOf(sportId, reg, game.plays, last) : atEnd ? 1 : 0;
  const side = (id: string | null) => sides.find((s) => s.id === id) ?? null;
  const name = sides.length === 2 ? `${sides[0].short} at ${sides[1].short}` : "This game";
  const lead = (score: Record<string, number>) => {
    const [a, b] = sides;
    if (!a || !b) return "";
    const [x, y] = [score[a.id] ?? 0, score[b.id] ?? 0];
    return x === y ? `${x}-${y}, level` : x > y ? `${a.short} ${x}-${y}` : `${b.short} ${y}-${x}`;
  };
  const shown = all ? [...seenPlays].filter((p) => !p.final && p.text).reverse().slice(0, 80) : null;
  const scoresOpen = !!clock && !away && started;
  // Just before the first play; a game on whose provider has no plays in yet, its own start (lane 6 part 44: Watch from kickoff said
  // "hasn't been played yet" on a game that's on).
  const firstMoment = startMoment(game.plays, started, game.startsAt);
  const goLive = async () => {
    // Skipping on from your own clock: where you'd got to marks the recap's "You stopped here".
    const was = clock?.mode === "synced" ? { ...clock, at: momentOf(clock, Date.now()) } : null;
    // What a skip passes counts as seen (lane 6 part 59), in every game of yours on it: Skip to live? has asked already. Otherwise
    // showing it asks where that counts it as watched (show-ask.tsx), and Not yet stays where you are.
    if (was) void showScore(event, league, { asked: true, lockIn: true });
    else if (heldAsk && !(await showScore(event, league))) return;
    if (heldAsk && recording) void setRecording(event, league, false);
    if (was) setStoppedAt(was.at);
    setWaitHalf(null);
    setClock(live());
    setSync(false);
    // From your own clock it asks first now (SyncSheet, 348 g), so no Undo after: it couldn't unsee what Skip showed.
  };
  // Baseball watching on: the next half-inning after yours, once it has begun live, is one tap at its first pitch.
  const nextHalf = (() => {
    if (!baseball || clock?.mode !== "synced" || !last?.half) return null;
    const n = last.half === "top" ? { inning: last.period, half: "bottom" as const } : { inning: last.period + 1, half: "top" as const };
    return momentAtHalf(game.plays, n.inning, n.half) != null ? n : null;
  })();
  const pitch = waitHalf ?? nextHalf;

  // Behind live on your own clock, each game as it stands at your moment (lane 6 part 33, the NFL live test's bug 3).
  const yourGames = yourGamesLive.map((g) => {
    const m = model.games.find((x) => x.leagueId === g.leagueId);
    const g2 = atYourMoment(g, at, m ? momentShare(m, g.rows, at, seenOf(m), event) : null, m ? momentRace(m, at, seenOf(m), event) : null);
    if (m?.kind !== "week") return g2;
    // The week over at your moment: this game's final reached and every other game of it final (or called off).
    const over = !!at.over && (m.week?.games ?? []).every((x) => x.id === event || x.final || x.state === "post" || !!x.called);
    return weekEnded(weekHeld(g2, heldIn(m, event)), over);
  });
  // The game's body (Stats, or your games and the plays), under the pinned overview in the top: a door's look away.
  const gameBody = !clock ? null : (
    <>
            {tab === "stats" ? (
              <WatchStats league={league} event={event} sides={sides} game={game} st={st} seen={seenPlays} live={clock.mode === "live"} atEnd={atEnd} fold={statsFold} yours={yourSide} />
            ) : (
            <>
            {atEnd && (
              <Recap
                league={league}
                event={event}
                plays={game.plays}
                sides={sides}
                score={st.score}
                couchId={couch?.id ?? null}
                mine={model.games.filter((g) => g.you.playing).map((g) => ({ seasonId: g.seasonId, leagueId: g.leagueId, episode: g.episode }))}
                focus={deep?.focus && deep.focus !== "calls" ? deep.focus : null}
                startsAt={startedAt != null ? new Date(startedAt).toISOString() : null}
                stoppedAt={stoppedAt}
                text={text}
                onWatchFrom={(at) => {
                  setStoppedAt(null);
                  setClock(startAt(at, Date.now()));
                }}
                atMoment={Object.fromEntries(
                  yourGamesLive.flatMap((g) => {
                    const m = model.games.find((x) => x.leagueId === g.leagueId);
                    // A team or a categories game (lane 6 part 58): its table and its words at your moment, the chip's own (your week
                    // against Bo), never live's table with the games played since.
                    if (!m?.bank && g.reads && !g.held) return [[g.leagueId, { table: g.rows.map((r) => ({ place: r.place, name: r.name, you: r.you })), sub: g.lead.fact || g.lead.line, chip: g.lead.module === "head-to-head" ? g.lead.chip : null }]];
                    // A week's picks: its table with this game's points at your moment, the chip's and its row's own (lane 6 part 62: "All 4
                    // tied" on the card under a chip saying 4th). Head to head keeps the week's race; a week with a game hidden, its count.
                    const wk = m?.kind === "week" ? yourGames.find((x) => x.leagueId === g.leagueId) : null;
                    if (wk && !wk.held && wk.rows.some((r) => r.total)) return [[g.leagueId, { table: wk.rows.map((r) => ({ place: r.place, name: r.name, you: r.you })), sub: wk.lead.fact || wk.lead.line, chip: wk.lead.module === "head-to-head" ? wk.lead.chip : null }]];
                    if (!m?.bank) return [];
                    const rows = atYourMoment(g, at, momentShare(m, g.rows, at, seenOf(m), event)).rows;
                    return [[g.leagueId, { table: rows.map((r) => ({ place: r.place, name: r.name, you: r.you })), sub: bankSaid(m.bank, at).fact }]];
                  })
                )}
                yours={yourCalls.length > 0 ? <CallsAtEnd answers={yourCalls} rows={byPoints ? night : []} league={league} event={event} open={deep?.focus === "calls"} /> : null}
              />
            )}
            {!atEnd && <YourGames onIt={matchupGames} calls={yourCalls} night={night} byPoints={byPoints} focus={deep?.focus ?? null} league={league} event={event} sides={sides} on={started && clock.mode === "live"} held={clock.mode === "synced"} couchId={couch?.id ?? null} moment={m} at={at} reached={reached} beat={seenPlays.length} stamp={(at) => gameTimeAt(league, game.plays, at)} players={{ game, plays: seenPlays, lines: st.lines, here: started && last ? here : null }} />}

            {/* The plays (Round 2m's feed): what changed the score as lines, newest first; every play one tap away. */}
            <section data-sport-feed className="mt-4">
              <div className="mx-4 flex items-baseline justify-between">
                <h2 className="type-label text-muted-foreground">{all ? "Every play" : "The scores"}</h2>
                {seenPlays.length > 0 && (
                  <button type="button" data-sport-all aria-pressed={all} onClick={() => setAll((x) => !x)} className="-my-2 h-11 px-1 text-body-small font-semibold underline underline-offset-[3px]">
                    {all ? "Just the scores" : "Every play"}
                  </button>
                )}
              </div>
              {!started || !seenPlays.length ? (
                <p className="mx-4 mt-3 text-detail leading-snug text-muted-foreground">Nothing yet: the plays come in here as the game reaches you.</p>
              ) : sportId === "football" ? (
                // Football's own: the yards first, then the type, under each drive (play-log.tsx; the user, 2026-12-06).
                <FootballLog plays={seenPlays} sides={sides} league={league} scoresOnly={!all} live={!atEnd} />
              ) : shown ? (
                <ol className="mt-1">
                  {shown.map((p) => (
                    <PlayLine key={p.id} league={league} p={p} side={side(p.team)} scored={scores.some((s) => s.play.id === p.id)} />
                  ))}
                </ol>
              ) : scores.length ? (
                <ol className="mt-1">
                  {[...scores].reverse().map(({ play, by }) => (
                    <PlayLine key={play.id} league={league} p={play} side={side(by)} scored line={lead(play.score)} />
                  ))}
                </ol>
              ) : (
                <p className="mx-4 mt-3 text-detail leading-snug text-muted-foreground">No score yet.{last?.text ? ` Latest: ${playWords(last.text)}` : ""}</p>
              )}
            </section>
            </>
            )}
    </>
  );
  // The overview (wa-overview-shape.md, "The sports twin"), pinned at the top's head while you watch: the Yours panel (a chip a game of
  // yours here with your place, the Calls chip for the couch's calls on it, the chosen one's answers with how each stands at your
  // moment) over the field, never hidden at any stop. Plays · Stats sit under it, a door's look away.
  const overviewOn = !!clock && !away;
  // A call just made on the game that you're not in yet (YourGames' three minutes, at your moment): the Calls chip's dot, and Answer
  // leads its row.
  const hereT = clock?.mode === "live" ? now : m;
  const waitingCall = dueCalls.calls.find((g) => !g.you?.playing && g.call!.at <= hereT && hereT - g.call!.at < 3 * 60_000 && (dueCalls.stateOf(g.leagueId) ?? "open") === "open") ?? null;
  const [right, decided] = [you?.right ?? 0, you?.of ?? 0];
  const ranked = night.filter((r) => r.place != null).length;
  // Never ahead of your bank: a win still on its way up to it would say so by the place.
  const place = byPoints && ranked > 1 && you?.place && (you.bank == null || you.bank === mid.bank) ? ordinalOf(you.place) : null;
  /** Asked in the row, where there's no line for it: what's on it is in the Calls chip's place over it. */
  const rowBet = mid.up?.row && mid.bet && mid.size ? <Tray bet={mid.bet} left={mid.left} onSize={mid.size} placed={mid.up.phase === "mine"} over /> : null;
  // The Calls chip's place is there from the start beside your games where calls come up, so an answer has somewhere to go; with no
  // games, once there's a call to show (never the one still on its plate, so nothing moves under it).
  const onPlate = mid.up && !mid.up.leaving && mid.up.phase !== "result" ? mid.up.item?.key : null;
  const hasCalls = yourCalls.some((a) => a.key !== onPlate) || !!waitingCall || (mid.on && mid.asks && !atEnd && yourGames.length > 0);
  const lensIds = [...yourGames.map((g) => g.leagueId), ...(hasCalls ? ["calls"] : [])];
  const chosen = lensOf(lensKept, lensIds);
  const chosenGame = yourGames.find((g) => g.leagueId === chosen) ?? null;
  const picked = pickedSides(model);
  const stopText = sp.stop === "compact" ? "Chat largest" : sp.stop === "reference" ? "Overview" : "Overview open";
  const playsCount = seenPlays.filter((p) => !p.final && p.text).length;
  // A door's look into the top (the bar's Plays and Stats, the row's door, an answer): the split opened for that one look (never kept),
  // the part scrolled in under the pinned overview (`focus`: a game's card, or "calls"); the same door again, or a drag, puts the kept
  // stop back.
  const lookInto = (part: "plays" | "stats", focus: string | null = null) => {
    if (deep?.part === part && deep.focus === focus && sp.looking) {
      setDeep(null);
      sp.unwiden();
      return;
    }
    setTab(part);
    setDeep({ part, focus });
    widen(0.8);
    scrollUnder(focus === "calls" ? ["[data-sport-yours-calls]", "[data-sport-cards]"] : focus ? [`[data-sport-card="${CSS.escape(focus)}"]`, `[data-sport-line="${CSS.escape(focus)}"]`, "[data-sport-cards]"] : ['[data-wa-part="game"]']);
  };
  // Answer, for a call waiting on you: its card in the strip (Plays), opened and brought into view.
  const answerCall = (id: string) => {
    if (showCall(id)) return;
    setTab("plays");
    widen(0.8);
    window.setTimeout(() => showCall(id), 80);
  };
  // Squares' chip says when the score is on your square (lane 6 part 31), at your moment.
  const chipGames = yourGames.map((g) => {
    // A Betting pool's chip is its one number at your moment (lane 6 part 49): what's riding, then your bank; never "Tied 1st" at 500.
    const bank = model.games.find((x) => x.leagueId === g.leagueId)?.bank;
    const chip = bank ? bankSaid(bank, at).chip : squaresWords(g, at, league)?.chip;
    return chip ? { ...g, lead: { ...g.lead, chip } } : g;
  });
  const yoursEl =
    !model.ready && model.couchId ? (
      <YoursLoading />
    ) : lensIds.length > 0 ? (
      <YoursPanel
        rowRef={rowRef}
        chips={<GameChips games={chipGames} calls={hasCalls ? { right, decided } : null} chosen={midRowOn(mid, false) ? "calls" : chosen} onChoose={setLens} fresh={NO_CHANGES} waiting={!!waitingCall && !mid.up} callsFill callsMark={mid.watched || mid.points ? <MidChip w={mid.watched} sides={sides} league={league} bank={mid.points ? mid.bank : null} /> : null} callsWide={mid.points} callsTag={place} callsLabel={mid.points ? `Tonight's calls. You have ${mid.bank} points${place ? `, ${place} of ${ranked}` : ""}` : null} callsBet={rowBet} />}
        row={
          sp.stop === "compact" ? null : midRowOn(mid, chosen === "calls") ? (
            <MidRow mid={mid} sides={sides} league={league} callsOn={chosen === "calls"} more={yourCalls.length - 1} onDoor={() => lookInto("plays", "calls")} onAsk={mid.reopen} onCard={answerCall} />
          ) : chosen === "calls" ? (
            <SportsYoursRow
              id="calls"
              kicker={byPoints && ranked > 1 ? topOf(night).map((r) => `${r.you ? "You" : r.name} ${r.bank ?? "–"}`).join(" · ") : decided ? `Your calls · ${right} of ${decided} right` : yourCalls.length ? "Your calls" : "Your calls · none yet"}
              answers={yourCalls}
              league={league}
              waiting={waitingCall && !mid.up ? { id: waitingCall.leagueId, ask: waitingCall.call!.text } : null}
              door="Open your calls"
              onDoor={() => lookInto("plays", "calls")}
              onOpen={(a) => lookInto(a.opens, a.opens === "plays" ? "calls" : null)}
              onAnswer={answerCall}
            />
          ) : chosenGame ? (
            <SportsYoursRow
              id={chosenGame.leagueId}
              // Pick a few's picks say how they stand at your moment (lane 6 part 23), behind live too: they're your moment's lines. A
              // sheet's one top-player pick isn't the game (lane 6 part 38): its kicker stays the game's standing.
              // A Betting pool (lane 6 part 49): your bank's fact over a chip a bet, each at your moment.
              kicker={((m) => (m?.bank ? bankSaid(m.bank, at).fact : null))(model.games.find((x) => x.leagueId === chosenGame.leagueId)) ?? (model.games.find((x) => x.leagueId === chosenGame.leagueId)?.tally ? null : namedWords(namedAnswers(chosenGame, at))) ?? squaresWords(chosenGame, at, league)?.kicker ?? gameKicker(chosenGame, model.games.find((x) => x.leagueId === chosenGame.leagueId)?.kind === "week")}
              answers={((m) => (m?.bank ? betAnswers({ leagueId: chosenGame.leagueId, bank: m.bank, named: chosenGame.named }, at) : m?.tally ? sheetAnswers(m, chosenGame.named, at) : [...gameAnswers(model, chosenGame.leagueId, at), ...teamAnswers(chosenGame, at, league), ...namedAnswers(chosenGame, at)]))(model.games.find((x) => x.leagueId === chosenGame.leagueId))}
              league={league}
              waiting={null}
              door={`Open ${chosenGame.name}`}
              onDoor={() => lookInto("plays", chosenGame.leagueId)}
              onOpen={(a) => lookInto(a.opens, a.opens === "plays" ? chosenGame.leagueId : null)}
              onAnswer={answerCall}
            />
          ) : null
        }
        said={null}
      />
    ) : null;
  // Before the first play the strip holds its height at rest, saying what's coming or where it stands, never an empty court (A3; the
  // main session, 2026-12-21: a basketball game with no plays drew an empty brown block): when it starts, in the sport's word; once on
  // with no plays in (a provider with none yet), the score in words when you see it ("Liberty lead 61–58"), and that none are in.
  const restWords = (() => {
    if (!started) return game.startsAt ? `${StartWord(league)} ${new Date(game.startsAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : "Starts soon";
    // On your own clock, short of the first play: it hasn't begun where you are ("Under way" said it had: the live test of 12-22).
    if (!atEnd && clock?.mode === "synced" && !seenPlays.length && game.plays.length) return `${StartWord(league)} hasn't reached you yet`;
    const [a, b] = sides;
    const seen = scoresOpen && a && b && (atEnd || sit?.status === "in") ? [score[a.id], score[b.id]] : null;
    const said = seen && seen[0] != null && seen[1] != null
      ? seen[0] === seen[1]
        ? `${atEnd ? "Ended tied" : "Tied"} at ${seen[0]}`
        : ((w, x, y) => `${w.short} ${atEnd ? "won" : "lead"} ${x}–${y}`)(seen[0] > seen[1] ? a : b, Math.max(seen[0], seen[1]), Math.min(seen[0], seen[1]))
      : null;
    return atEnd ? `Final${said ? ` · ${said}` : ""}` : `${said ?? "Under way"} · no plays in yet`;
  })();

  return (
    <Layer label={`Live: ${name}`}>
      {/* The top (Round 2m): the two sides and their scores on your clock, where the game is, and which clock you're on. */}
      <header data-sport-live-top data-sport-moment={Number.isFinite(m) ? Math.round(m) : undefined} className="grid grid-cols-[44px_1fr_auto_44px] items-center gap-2 px-4 pt-2.5">
        <button type="button" aria-label="Close" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-card">
          <X className="size-5" aria-hidden />
        </button>
        <div className="flex min-w-0 items-center gap-1.5" aria-label={sides.length === 2 && scoresOpen ? `${sides[0].short} ${score[sides[0].id] ?? 0}, ${sides[1].short} ${score[sides[1].id] ?? 0}` : name}>
          {sides.map((s, i) => {
            // While a scoring play is drawn, the score it brings comes with the ball (the field holds the one before it till then).
            const mine = field?.hold?.[s.id] ?? score[s.id] ?? 0;
            const theirs = field?.hold?.[sides[1 - i]?.id ?? ""] ?? score[sides[1 - i]?.id ?? ""] ?? 0;
            // Three digits (basketball's) set a size smaller, so they never run into the marks.
            const wide = Math.max(mine, theirs) >= 100;
            // Your pick on a score strip (DESIGN.md): a side you picked to win in any of your games here wears a 2 px white underline
            // under its mark, green once it came true at your moment (both sides when your games picked both).
            const came = atEnd && (score[s.id] ?? 0) > (score[sides[1 - i]?.id ?? ""] ?? 0);
            const team = <TeamMark abbr={s.abbr} color={s.color} size="sm" team={`team:${league}:${s.id}`} />;
            const plain = picked.has(s.id) ? (
              <span className="relative inline-grid flex-none">
                {team}
                <i aria-hidden data-sport-yours={came ? "right" : "picked"} className={`absolute inset-x-0 -bottom-1 h-[2px] ${came ? "bg-good" : "bg-foreground"}`} />
              </span>
            ) : (
              team
            );
            // Football: the ball under the side that has it, a yellow flag on a side flagged on the play you're at.
            const mark = !field ? (
              plain
            ) : (
              <span className="fp-mwrap" data-sport-has={field.poss === s.id || undefined} data-has={field.poss === s.id || undefined} data-flagged={field.flagged === s.id || undefined}>
                {plain}
                <i className="fp-pball" aria-hidden />
                <i className="fp-pflag" aria-hidden>
                  <svg width="12" height="13" viewBox="0 0 12 12">
                    <path d="M2 1v10" stroke="var(--chyron)" strokeWidth="1.6" />
                    <path d="M2 1.4c2-.8 3.6.6 5.6 0 .9-.3 1.7-.4 2.4-.3v5.2c-.7-.1-1.5 0-2.4.3-2 .6-3.6-.8-5.6 0z" fill="var(--chyron)" />
                  </svg>
                </i>
              </span>
            );
            const num = (
              <b data-sport-score={s.abbr ?? s.id} className={`type-num text-center leading-none tabular-nums ${wide ? "min-w-10 text-[25px]" : "w-8 text-[30px]"} ${mine >= theirs && scoresOpen ? "" : "text-muted-foreground"}`}>
                {scoresOpen ? mine : "–"}
              </b>
            );
            return (
              <span key={s.id} className="flex items-center gap-1.5">
                {i === 0 ? (
                  <>
                    {mark}
                    {num}
                  </>
                ) : (
                  <>
                    {num}
                    {mark}
                  </>
                )}
              </span>
            );
          })}
        </div>
        <div className="min-w-0 max-w-[100px] text-right">
          {/* A long start ("PUCK DROP 2:00 PM", "FIRST PITCH 7:05 PM") breaks before its time rather than run under the home team's mark (the NHL live test). */}
          <b data-sport-where className="type-caption block text-balance text-[17px] leading-tight">{where}</b>
          <small data-sport-clock={clock?.mode ?? "none"} className="flex items-center justify-end gap-1.5 whitespace-nowrap text-detail text-muted-foreground">
            {clock?.mode === "live" && !atEnd && started && <RefreshDot dot="bg-live" ring="text-live" askedAt={game.askedAt} nextAt={game.nextAt} />}
            {clock?.mode === "synced" && <RefreshDot dot={clock.running ? "bg-good" : "bg-muted-foreground"} ring={clock.running ? "text-good" : "text-muted-foreground"} askedAt={game.askedAt} nextAt={game.nextAt} />}
            {stateWord}
          </small>
        </div>
        <button type="button" data-sport-sync aria-label="Where you are in the game" onClick={() => setSync(true)} disabled={!started} className="grid size-11 place-items-center rounded-full outline-1 -outline-offset-1 outline-border disabled:opacity-40">
          <Clock3 className="size-5" aria-hidden />
        </button>
      </header>

      {/* The bar row: the game so far on your clock, each score a pin in the colour of the side that scored; while you watch, its doors
          at the end, Plays and Stats, each opening the top for one look. Over, the recap is the one way in, both its tabs (lane 6 part 65: they
          were offered twice). */}
      <div className={overviewOn ? "mx-4 mt-1 flex h-8 flex-none items-center gap-3" : "contents"}>
        <div className={`relative h-4 ${overviewOn ? "min-w-0 flex-1" : "mx-4 mt-3"}`} aria-hidden data-sport-bar>
          <span className="absolute inset-x-0 top-[7px] h-[3px] rounded-sm bg-card" />
          <span className="absolute left-0 top-[7px] h-[3px] rounded-sm bg-edge" style={{ width: `${bar * 100}%` }} />
          {Array.from({ length: reg - 1 }, (_, i) => (
            <span key={i} className="absolute top-[5px] h-[7px] w-px bg-white/25" style={{ left: `${((i + 1) / reg) * 100}%` }} />
          ))}
          {/* A pin a score, where scores are few (not basketball's, a basket a minute). */}
          {sportId !== "basketball" && !away && scores.map(({ play, by }) => (
            <span
              key={play.id}
              data-pin={side(by)?.abbr ?? ""}
              className="absolute top-[3.5px] -ml-[5px] size-2.5 rounded-full shadow-[0_0_0_1.5px_rgba(255,255,255,.75)]"
              style={{ left: `${progressOf(sportId, reg, game.plays, play) * 100}%`, background: side(by)?.color ? `#${side(by)!.color}` : "var(--foreground)" }}
            />
          ))}
          {!atEnd && scoresOpen && <span className="absolute top-0 -ml-px h-[17px] w-[3px] rounded-sm bg-foreground" style={{ left: `${bar * 100}%` }} />}
        </div>
        {overviewOn && !(atEnd && sides.length === 2) && (
          <>
            <BarDoor id="plays" label="Plays" count={playsCount} open={deep?.part === "plays" && sp.looking} onOpen={() => lookInto("plays")} />
            <BarDoor id="stats" label="Stats" count={0} open={deep?.part === "stats" && sp.looking} onOpen={() => lookInto("stats")} />
          </>
        )}
      </div>

      {/* The split: on top the overview, pinned at its own height so the seam never cuts a row (Yours, then the field); Plays · Stats
          scroll under it once a door or a drag opens the split; the chat under the seam with about two thirds of the phone. Before
          you've chosen how you're watching, the choice alone. */}
      <div
        key={overviewOn ? "overview" : "plain"}
        ref={topRef}
        data-sport-top
        data-live-top
        className={overviewOn ? "relative min-h-0 pt-1.5" : "relative mt-2 min-h-0 flex-1 overflow-y-auto pb-3"}
      >
        {!clock ? (
          // Watch from (BACKLOG 306, round 2: "just give them the time picker up front and set to start-of-game by default"): the game
          // clock, set to the start, and one button; Go live or Skip to the end under it. Nothing of the game shown until you start.
          <WatchFrom
            key={event}
            league={league}
            plays={game.plays}
            regulation={reg}
            firstMoment={firstMoment}
            over={over}
            held={heldAsk}
            liveWhere={(() => {
              const newest = [...game.plays].reverse().find((p) => !p.final);
              return newest ? whenOf(league, newest) : null;
            })()}
            waiting={{
              lines: (room?.messages ?? []).filter((x) => x.event === event).length,
              faces: [...new Map((room?.messages ?? []).filter((x) => x.event === event).map((x) => [x.userId ?? x.id, { id: x.userId ?? x.id, name: x.name }])).values()],
              subs: [...new Set((reddit?.threads ?? []).map((t) => t.sub))],
              games: myGames,
            }}
            onStart={(at) => setClock(startAt(at, Date.now()))}
            onHalf={(inning) => {
              const at = momentAtHalf(game.plays, inning, "top");
              if (at == null) return;
              // Held just before its first pitch, until you tap at it.
              setClock({ mode: "synced", at: at - 1000, wall: Date.now(), running: false });
              setWaitHalf({ inning, half: "top" });
            }}
            onLive={goLive}
          />
        ) : away ? (
          <p data-sport-held className="mx-4 mt-24 text-center text-detail text-muted-foreground">
            The game is held while you choose
          </p>
        ) : (
          <>
            <div ref={overRef} data-wa-overview className="sticky top-0 z-[3] flex flex-col gap-1.5 bg-background pb-1.5 before:absolute before:inset-x-0 before:-top-4 before:h-4 before:bg-background">
              {/* Its ground reaches up over the pane's top padding, as the show's does (lane 6 part 62: the recap showed through above the chips). */}
              {yoursEl}
              {/* Where the game stands at your moment: the field, the diamond, the court or the rink (live-strip.tsx); before the
                  first play, the matchup and when it starts or how it stands. */}
              <div className="[&>section]:mt-0">
                {/* Over at your moment: how it ended, never the last down still drawn (end-strip.tsx). */}
                <Stage
                  over={atEnd && sides.length === 2}
                  field={<SpotStrip sides={sides} plays={seenPlays} lines={st.lines} people={game.people} onField={setField} rest={{ sport: sportId, words: restWords, matchup: name }} />}
                  end={sides.length === 2 ? <EndStrip league={league} sides={[sides[0], sides[1]]} plays={seenPlays} score={st.score} regulation={reg} periodWord={game.sport.periods.word} onRecap={() => lookInto("plays")} /> : null}
                />
              </div>
            </div>
            <div data-wa-part="game" className="pb-4">
              <LiveTabs on={tab} onTab={setTab} />
              {gameBody}
            </div>
            <div ref={tailRef} aria-hidden data-wa-tail />
          </>
        )}
      </div>

      {clock && !away && (
        <LiveChat
          names={surnames(Object.values(game.people).map((x) => x.name))}
          sides={sides}
          overview={{ stops: sp, top: topRef, over: overRef, row: rowRef, text: stopText, onDrag: () => setDeep(null) }}
          league={league}
          event={event}
          eventAt={game.startsAt ? new Date(game.startsAt).toISOString() : null}
          name={name}
          couchId={couch?.id ?? null}
          reddit={reddit}
          live={clock.mode === "live"}
          moment={m}
          momentAt={(pool, wall) => {
            if (clock.mode !== "live") return momentOf(clock, wall);
            // Live: the newest thing known (the last play, the newest comment), never past now: a replayed game's are older than now.
            const lastAt = last ? playMoment(last) : null;
            const newest = Math.max(lastAt ?? -Infinity, ...pool.map((x) => x.at));
            return Math.min(wall, Number.isFinite(newest) ? newest : wall);
          }}
          scored={scores.length}
          paused={sync}
          stamp={(at) => gameTimeAt(league, game.plays, at)}
          where={started && !atEnd ? here : null}
          over={atEnd}
          mid={mid}
          tally={atEnd && mid.up?.phase !== "tally" && mid.up?.phase !== "result" ? night : []}
          byPoints={byPoints}
          onCalls={() => lookInto("plays", "calls")}
          above={
            pitch && (
              <button
                type="button"
                data-sport-first-pitch={waitHalf ? "waiting" : "next"}
                onClick={() => {
                  const at = momentAtHalf(game.plays, pitch.inning, pitch.half);
                  if (at == null) return;
                  setWaitHalf(null);
                  setClock(startAt(at, Date.now()));
                }}
                className="nd-press mx-3 mb-2 flex h-14 flex-none flex-col items-center justify-center rounded-[4px] bg-chyron text-chyron-foreground"
              >
                <span className="text-[17px] font-bold leading-none">Tap at its first pitch</span>
                <small className="text-detail font-semibold opacity-80">{halfName(pitch.inning, pitch.half)}</small>
              </button>
            )
          }
        />
      )}
      {away && clock && (
        <WelcomeBack
          open
          awayMs={away.ms}
          back={away.left.words ?? gameTimeAt(league, game.plays, away.left.moment ?? 0) ?? "Where you were"}
          carry={
            clock.mode === "live"
              ? { title: "Carry on live", line: `${(() => {
                  const newest = [...game.plays].reverse().find((p) => !p.final);
                  return newest ? `${whenOf(league, newest)} now · ` : "";
                })()}shows the score` }
              : { title: `Carry on at ${here ?? "your clock"}`, line: "Your clock kept running while you were away" }
          }
          onBack={() => {
            if (away.left.moment != null) setClock(startAt(away.left.moment, Date.now()));
            setAway(null);
          }}
          onCarry={() => setAway(null)}
        />
      )}
      <SyncSheet
        open={sync}
        onOpenChange={setSync}
        league={league}
        game={game}
        clock={clock}
        baseball={baseball}
        hidden={hidden}
        onLive={goLive}
        onStart={
          firstMoment != null
            ? () => {
                setWaitHalf(null);
                setClock(startAt(firstMoment, Date.now()));
                setSync(false);
              }
            : null
        }
        onAt={(at) => {
          setWaitHalf(null);
          setClock(setTo(clock ?? live(), Date.now(), at));
          setSync(false);
        }}
        onHalf={(inning, half) => {
          const at = momentAtHalf(game.plays, inning, half);
          if (at == null) return;
          // Held just before its first pitch, until you tap at it.
          setClock({ mode: "synced", at: at - 1000, wall: Date.now(), running: false });
          setWaitHalf({ inning, half });
          setSync(false);
        }}
        onPause={clock?.mode === "synced" ? () => setClock(clock.running ? pause(clock, Date.now()) : resume(clock, Date.now())) : null}
      />
    </Layer>
  );
}

/** A door at the bar row's end (wa-overview-shape.md: "Plays 12", "Stats"): 13 px bold muted, its count in the ink, a chevron that turns
 *  while its look is open; 32 px tall in a 44 px target. */
function BarDoor({ id, label, count, open, onOpen }: { id: string; label: string; count: number; open: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      data-sport-door={id}
      aria-expanded={open}
      onClick={onOpen}
      className="nd-press relative flex h-8 flex-none items-center gap-1 text-detail font-bold text-muted-foreground after:absolute after:-inset-x-1 after:-inset-y-1.5 after:content-['']"
    >
      {label}
      {count > 0 && <span className="type-num text-num-row text-foreground">{count}</span>}
      <ChevronRight className={`size-4 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden />
    </button>
  );
}

/**
 * The header's dot, ringed by the wait for the game's next answer from ESPN (the user, 2026-11-29: "a subtle animation or bar that
 * fills that'll tell us when the next refresh is"): the ring fills until the next ask, about every 15 s, and the dot pops as an
 * answer lands. No ring once there's nothing more to ask; under reduced motion, the dot alone.
 */
function RefreshDot({ dot, ring, askedAt, nextAt }: { dot: string; ring: string; askedAt: number | null; nextAt: number | null }) {
  const wait = askedAt != null && nextAt != null ? Math.max(0, nextAt - askedAt) : null;
  return (
    <span aria-hidden data-sport-refresh={wait != null ? Math.round(wait / 1000) : undefined} className={`relative grid size-3.5 flex-none place-items-center ${ring}`}>
      {wait != null && (
        <svg key={`ring:${askedAt}`} viewBox="0 0 14 14" className="absolute inset-0 -rotate-90 motion-reduce:hidden">
          <circle cx="7" cy="7" r="6" fill="none" strokeWidth="1.5" className="stroke-current opacity-20" />
          <circle cx="7" cy="7" r="6" fill="none" strokeWidth="1.5" pathLength={100} strokeDasharray="100" className="refresh-fill stroke-current" style={{ animationDuration: `${wait}ms` }} />
        </svg>
      )}
      <i key={`dot:${askedAt ?? 0}`} className={`size-2 rounded-full ${dot} motion-safe:animate-[chat-pop_.3s_ease-out]`} />
    </span>
  );
}


/**
 * Where you are in the game (decisions.md 2026-11-28, the user's: syncing matches what your screen shows, never the score): a clock
 * sport types the period and the clock on screen; baseball picks the half-inning on screen and taps at its first pitch. Skip to
 * live and From the start always; a clock of your own can pause.
 */
function SyncSheet(p: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  league: string;
  game: LiveGame;
  clock: GameClock | null;
  baseball: boolean;
  hidden: boolean;
  onLive: () => void;
  onStart: (() => void) | null;
  onAt: (at: number) => void;
  onHalf: (inning: number, half: "top" | "bottom") => void;
  onPause: (() => void) | null;
}) {
  const plays = p.game.plays.filter((x) => !x.final);
  const periods = [...new Set(plays.map((x) => x.period))];
  const reg = p.game.sport.periods.regulation;
  const [period, setPeriod] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [why, setWhy] = useState<string | null>(null);
  // Skip to live from your own clock asks in place first (348 g): it shows what happened since, and an Undo can't unsee a score; the
  // three buttons sit side by side, so Pause → Skip is an easy slip.
  const [skipAsk, setSkipAsk] = useState(false);
  const behindNow = p.clock?.mode === "synced";
  const shownPeriod = period ?? periods[periods.length - 1] ?? 1;
  const halves: { inning: number; half: "top" | "bottom" }[] = [];
  for (const x of plays) if (x.half && !halves.some((h) => h.inning === x.period && h.half === x.half)) halves.push({ inning: x.period, half: x.half });
  const set = () => {
    // Hockey: what's typed is TV's time left; ESPN's plays count the time gone.
    const typed = clockSecs(text.trim());
    const asPlays = elapsedClock(p.league) && typed != null ? mmss(periodSeconds(shownPeriod, Math.max(0, ...plays.filter((x) => x.period === shownPeriod).map((x) => clockSecs(x.clock) ?? 0))) - typed) : text.trim();
    const at = momentAtClock(p.game.plays, shownPeriod, asPlays, countsDown(p.game.plays, shownPeriod));
    if (at == null) return setWhy("That part of the game hasn't been played yet. Check the clock on your screen.");
    setWhy(null);
    p.onAt(at);
  };
  return (
    <Sheet open={p.open} onOpenChange={p.onOpenChange} title="Where are you?" subtitle={p.baseball ? "The half-inning on your screen" : "The clock on your screen"}>
      <div data-sport-sync-sheet className="flex flex-col gap-3 pb-1">
        {p.baseball ? (
          <div className="flex flex-col gap-1.5">
            <p className="text-detail text-muted-foreground">Pick the one coming up on your screen, then tap at its first pitch.</p>
            {[...halves]
              .reverse()
              .slice(0, 9)
              .map((h) => (
                <button key={`${h.inning}${h.half}`} type="button" data-sport-half={`${h.half}-${h.inning}`} onClick={() => p.onHalf(h.inning, h.half)} className="nd-press flex h-12 items-center rounded-[4px] bg-card px-3.5 text-row font-semibold">
                  {halfName(h.inning, h.half)}
                </button>
              ))}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Period">
              {Array.from({ length: Math.max(reg, ...periods) }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={shownPeriod === n}
                  data-sport-period={n}
                  disabled={!periods.includes(n)}
                  onClick={() => setPeriod(n)}
                  className={`h-11 min-w-12 rounded-[4px] px-3 text-row font-bold disabled:opacity-35 ${shownPeriod === n ? "chosen" : "outline-1 -outline-offset-1 outline-border"}`}
                >
                  {periodOf(p.league, n, false, null).short}
                </button>
              ))}
            </div>
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                set();
              }}
            >
              <input
                data-sport-clock-input
                value={text}
                // Digits alone, the colon put in as you type ("323" is 3:23): a phone's number pad has no colon (the user, 2026-11-29).
                onChange={(e) => {
                  const d = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setText(d.length > 2 ? `${d.slice(0, -2)}:${d.slice(-2)}` : d);
                }}
                inputMode="numeric"
                placeholder="11:14"
                aria-label="The clock on your screen"
                className="type-num h-12 w-28 rounded-[4px] bg-card px-3 text-center text-num outline-1 -outline-offset-1 outline-border"
              />
              <button type="submit" data-sport-clock-set disabled={!/^\d{1,2}:\d{2}$/.test(text.trim())} className="h-12 flex-1 rounded-[4px] bg-plate text-body font-bold text-plate-foreground disabled:opacity-50">
                I&rsquo;m here
              </button>
            </form>
            {why && (
              <p data-sport-sync-why className="text-detail text-muted-foreground">
                {why}
              </p>
            )}
          </>
        )}
        {skipAsk && behindNow ? (
          <div data-sport-live-ask className="mt-1 flex flex-wrap items-center gap-2">
            <span className="min-w-0 flex-[1_1_100%] text-body-small leading-snug">
              <b>Skip to live?</b> <span className="text-muted-foreground">You&rsquo;ll see everything that&rsquo;s happened since your clock{p.hidden ? ", the score too" : ""}.</span>
            </span>
            <button type="button" data-sport-live-stay onClick={() => setSkipAsk(false)} className="nd-press ml-auto h-11 rounded-full bg-secondary px-4 text-body-small font-bold">
              Stay
            </button>
            <button
              type="button"
              data-sport-live-go
              onClick={() => {
                setSkipAsk(false);
                p.onLive();
              }}
              className="nd-press h-11 rounded-full bg-foreground px-4 text-body-small font-bold text-background"
            >
              Skip to live
            </button>
          </div>
        ) : (
        <div className="mt-1 flex gap-2">
          {p.onStart && (
            <button type="button" data-sport-from-start onClick={p.onStart} className="h-11 flex-1 rounded-[4px] text-body-small font-bold outline-1 -outline-offset-1 outline-border">
              From the start
            </button>
          )}
          {p.onPause && (
            <button type="button" data-sport-pause onClick={p.onPause} className="h-11 flex-1 rounded-[4px] text-body-small font-bold outline-1 -outline-offset-1 outline-border">
              {p.clock?.mode === "synced" && p.clock.running ? "Pause" : "Play"}
            </button>
          )}
          {p.clock?.mode !== "live" && (
            <button type="button" data-sport-live onClick={() => (behindNow ? setSkipAsk(true) : p.onLive())} className="h-11 flex-1 rounded-[4px] text-body-small font-bold outline-1 -outline-offset-1 outline-border">
              Skip to live
            </button>
          )}
        </div>
        )}
        {p.hidden && p.clock?.mode !== "live" && !skipAsk && <p className="text-detail text-muted-foreground">Skip to live shows the score now, everywhere.</p>}
      </div>
    </Sheet>
  );
}

/** The chat's call line asking for its card in the strip (SportLive listens). */
const SHOW_CALL = "gys-show-call";
/** A call's card in the strip, brought into view; false when there's none there (the line opens the card in place instead). */
function showCall(leagueId: string): boolean {
  if (!document.querySelector(`[data-strip-call="${CSS.escape(leagueId)}"]`)) return false;
  window.dispatchEvent(new CustomEvent(SHOW_CALL, { detail: leagueId }));
  return true;
}

/** Swearing masked (on by default: BACKLOG 277), its first letter kept: "f•••". */
const SWEARS = /\b(motherf\w*|f+u+c+k+\w*|sh+i+t+\w*|bitch\w*|cunts?|assholes?|dickheads?|bastards?|piss(ed)?)\b/gi;
export const masked = (t: string) => t.replace(SWEARS, (w) => w[0] + "•".repeat(Math.max(1, w.length - 1)));

/** Reddit's text as you've chosen to see it: swearing masked (the default), or as written (Profile.redditSwearing, migration 0463). */
export function useRedditText(): (t: string) => string {
  const shown = useProfile().data?.redditSwearing === true;
  return shown ? (t) => t : masked;
}

/** Names covered in Reddit's comments when you've chosen it (Settings: Hide names in Reddit comments, Profile.redditNamesHidden,
 *  migration 0485): the cast's or the game's players' (`names`); null shows them as written. */
export function useNameCover(names: string[]): NameCover | null {
  const on = useProfile().data?.redditNamesHidden === true;
  const key = on ? names.join("|") : "";
  return useMemo(() => (key ? nameCover(key.split("|")) : null), [key]);
}

/** A sport's players as Reddit names them: by surname (the user, 2026-12-20), a suffix left off ("Jr.", "III"). */
export const surnames = (names: string[]) => names.map((n) => n.replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, "").trim().split(/\s+/).pop() ?? "").filter((x) => x.length > 2);

/** The room's Reddit layer's switch for swearing: hidden (the default) or shown as written; saved to your account. */
// Which teams' game threads you're hiding in a game (the user, 2026-11-29: both teams' threads, a switch a side beside swearing's).
// Kept for the visit, per game: hiding one side's thread is about this matchup, not the team for good.
const hiddenSides = new Map<string, string[]>();
const sideListeners = new Set<() => void>();
const NONE: string[] = [];
export function useRedditSides(event: string): [string[], (sub: string, all: string[]) => void] {
  const hidden = useSyncExternalStore(
    (l) => {
      sideListeners.add(l);
      return () => sideListeners.delete(l);
    },
    () => hiddenSides.get(event) ?? NONE,
    () => NONE
  );
  const toggle = (sub: string, all: string[]) => {
    const was = hiddenSides.get(event) ?? NONE;
    const next = was.includes(sub) ? was.filter((x) => x !== sub) : [...was, sub];
    // Never every side hidden: the last one shown stays on (hide the line from the room's layer instead).
    if (all.every((x) => next.includes(x))) return;
    hiddenSides.set(event, next);
    sideListeners.forEach((l) => l());
  };
  return [hidden, toggle];
}

/** The room's Reddit layer's side switches: one chip a thread (r/eagles, r/nyjets), on while its comments show. Only with two. */
export function SideSwitch({ subs, hidden, onToggle }: { subs: string[]; hidden: string[]; onToggle: (sub: string) => void }) {
  if (subs.length < 2) return null;
  return (
    <span role="group" aria-label="Whose thread" className="flex flex-wrap items-center gap-1.5">
      {subs.map((s) => {
        const on = !hidden.includes(s);
        return (
          <button
            key={s}
            type="button"
            data-reddit-side={s}
            aria-pressed={on}
            onClick={() => onToggle(s)}
            className={`nd-press h-9 rounded-[3px] px-3 text-detail font-semibold ${on ? "chosen" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge line-through"}`}
          >
            r/{s}
          </button>
        );
      })}
    </span>
  );
}

export function SwearSwitch() {
  const p = useProfile().data;
  const after = useAfterProfile();
  const [busy, setBusy] = useState(false);
  if (!p) return null;
  const shown = p.redditSwearing;
  return (
    <button
      type="button"
      data-reddit-swearing={shown ? "shown" : "hidden"}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await after(await profileApi.save({ redditSwearing: !shown }));
        } finally {
          setBusy(false);
        }
      }}
      className="flex h-11 items-center gap-1 self-start text-detail text-muted-foreground"
    >
      Swearing {shown ? "shown" : "hidden"} · <span className="font-semibold text-foreground underline underline-offset-[3px]">{shown ? "Hide it" : "Show it"}</span>
    </button>
  );
}

/** What paces Reddit's comments in: the pool, your moment, what's been said. How many come is the phone's Reddit pace
 *  (useRedditPace: every comment, or the top few of each minute). */
type RedditPace = {
  pool: RedditComment[];
  /** Live (the no-thread link shows), or your own clock. */
  live: boolean;
  /** Your moment in the thread's time (ms) at the wall time `now`, given what's been read: a game's clock, or an episode's airtime
   *  plus where you are in it. Read in the pacer's own timer, never while drawing. */
  moment: (pool: RedditComment[], now: number) => number;
  scored: number;
  said: RedditComment[];
  /** How long a comment waits past its moment (a game's: redditDelay); a minute when left out (a show's watch along, whose stamps count
   *  on it). */
  delay?: (live: boolean, pace: RedditPaceValue) => number;
  /** Opened, or your moment jumped: the last `n` before it come at once, so the chat isn't empty until the next (the user,
   *  2026-12-16; shows). `ready`: the pool is the one for where you are now. */
  back?: { n: number; ready: boolean };
  /** Paused: your moment stands still, and nothing more comes until it moves. */
  held?: boolean;
  /** Opened or jumped: how far back before your moment it starts (ms), where something else (a show's history up to the whole minute
   *  before) holds what's earlier; `said` keeps any of those from coming twice. */
  catchUp?: number;
  /** `back`: one of those, said before you got here. */
  onSay: (c: RedditComment, back?: boolean) => void;
};

export { REDDIT_DELAY };
/** How far back past the delay a comment can still come (a slow poll, a thread read late); older ones are skipped. */
const LOOK_BACK = 3 * 60_000;
const MINUTE = 60_000;

/**
 * Reddit's thread into the chat (BACKLOG 277; pace: the user, 2026-12-09: "Add some reddit comment pacing control. Like live, or X
 * per minute only getting top. Minute delay always"). A comment comes REDDIT_DELAY after its moment, never sooner, and nothing past
 * your moment ever comes (live, your moment is now: a comment's time is the airing's). Every comment (pace "all"): each in its order
 * as it comes due. The top N a minute: every 60/N s, the most upvoted of the minute just due (-3 and below never); a score reached
 * brings the next at once. The pool is gathered across reads (a read is the newest 100), its votes updated each read. Opening, a new
 * pace or a jump in your moment starts from there (no backlog in a rush), after the last few before it when asked for (`back`).
 */
export function useRedditPacer(p: RedditPace) {
  const [pace] = useRedditPace();
  const ref = useRef({ ...p, pace });
  useEffect(() => {
    ref.current = { ...p, pace };
  });
  const kick = useRef<() => void>(() => {});
  useEffect(() => {
    let t = 0;
    const kept = new Map<string, RedditComment>();
    const sent = new Set<string>();
    let from: number | null = null;
    let cutWas = 0;
    let nextAt = 0;
    let paceWas: RedditPaceValue | null = null;
    let backDue = false;
    const tick = (now = Date.now(), force = false) => {
      const { pool, live, moment, said, onSay, pace, back, held, catchUp, delay } = ref.current;
      if (!pool.length) {
        // Reddit off, paused or nothing read: nothing comes, and what was gathered goes.
        kept.clear();
        from = null;
        return;
      }
      for (const c of pool) kept.set(c.id, c);
      const subs = new Set(pool.map((c) => c.sub));
      const cut = (live ? now : moment(pool, now)) - (delay ? delay(live, pace) : REDDIT_DELAY);
      for (const [id, c] of kept) if (c.at < cut - LOOK_BACK || c.at > cut + 10 * MINUTE) kept.delete(id);
      for (const c of said) sent.add(c.id);
      // Opened, a new pace, or your moment jumped (a seek, a pause): from the last few seconds (every comment) or the last minute.
      if (from == null || paceWas !== pace || cut < cutWas - 5_000 || cut > cutWas + 30_000) {
        if (paceWas === pace || from == null) backDue = !!back;
        from = cut - Math.max(pace === "all" ? 8_000 : MINUTE, catchUp ?? 0);
        paceWas = pace;
        nextAt = 0;
      }
      cutWas = cut;
      if (backDue && back?.ready) {
        // The last few: at a top pace, the most upvoted of the minutes they'd have come in; a quiet thread, simply the last.
        const passed = pool.filter((c) => c.at <= cut && c.score > -3).sort((a, b) => b.at - a.at);
        const near = pace === "all" ? [] : passed.filter((c) => c.at > cut - Math.ceil(back.n / pace) * MINUTE);
        const few = near.length > back.n ? near.sort((a, b) => b.score - a.score).slice(0, back.n) : passed.slice(0, back.n);
        for (const c of few.sort((a, b) => a.at - b.at)) {
          if (sent.has(c.id)) continue;
          sent.add(c.id);
          onSay(c, true);
        }
        if (few.length) {
          backDue = false;
          if (pace !== "all") nextAt = now + MINUTE / pace;
        }
      }
      if (held) return;
      const due = [...kept.values()].filter((c) => c.at > from! && c.at <= cut && !sent.has(c.id) && subs.has(c.sub) && c.score > -3);
      const say = (c: RedditComment) => {
        sent.add(c.id);
        onSay(c);
      };
      if (pace === "all") due.sort((a, b) => a.at - b.at).forEach(say);
      else if (force || now >= nextAt) {
        const best = due.filter((c) => c.at > cut - MINUTE).sort((a, b) => b.score - a.score || b.at - a.at)[0];
        if (best) {
          say(best);
          nextAt = now + MINUTE / pace;
        }
      }
    };
    const loop = () => {
      tick();
      t = window.setTimeout(loop, 1000);
    };
    kick.current = () => tick(Date.now(), true);
    t = window.setTimeout(loop, 1200);
    return () => window.clearTimeout(t);
  }, []);
  // A score reached: the next of the top comes at once.
  const scoredWas = useRef(p.scored);
  useEffect(() => {
    if (p.scored > scoredWas.current) kick.current();
    scoredWas.current = p.scored;
  }, [p.scored]);
}

/** ESPN's play text without its formation and its long snapper's and holder's names: "(Shotgun) B.Purdy pass … Center-J.Weeks,
 *  Holder-C.Waitman." reads "B.Purdy pass …". */
const playWords = (t: string) =>
  t
    .replace(/^\s*\([^)]*\)\s*/, "")
    .replace(/,?\s*\b(Center|Holder)-[A-Z][\w.'-]*/g, "")
    .replace(/\s+([,.])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();

function PlayLine({ league, p, side, scored, line }: { league: string; p: Play; side: Side | null; scored: boolean; line?: string }) {
  return (
    <li data-sport-play={p.id} data-scored={scored || undefined} className="mx-4 grid grid-cols-[56px_1fr] gap-3 border-b border-border py-3 last:border-b-0">
      <span className="type-num pt-0.5 text-detail text-muted-foreground">{whenOf(league, p)}</span>
      <span className="flex min-w-0 items-start gap-2.5">
        {side && <TeamMark abbr={side.abbr} color={side.color} size="xs" />}
        <span className="min-w-0">
          <span title={p.text} className={`line-clamp-3 text-row leading-snug ${scored ? "font-bold" : ""}`}>
            {playWords(p.text)}
          </span>
          {line && <small className="mt-0.5 block text-detail text-muted-foreground">{line}</small>}
        </span>
      </span>
    </li>
  );
}

/**
 * Your games and calls on this game (Round 2m's cards; the user, 2026-11-30: "the top section is swipable of calls I made (or need
 * to make)"): each a card you swipe. A game's card has your place and the table around you, scored live by the server
 * (live-lines.ts) and asked again every 30 s while the game's on; a one-game call says which side you took. A call's card is its chat
 * card (call-card.tsx), answered or followed in either place: the ones you're in, and one just made that you can still get in on.
 * The order: open calls (newest first: one waiting on you leads, outlined), your games, then the calls that have closed or played
 * out, newest first; a card that moves (a call closing) keeps the strip on it. Dots under it say how many and which you're on.
 * `held`: you're behind live on your own clock, and the server's tables are live's, so a game of picks' card is its table at your
 * moment (lane 6 part 33) and a team game's holds its points, its faces' lines your moment's; a call's card holds what happened until
 * you're past it, and a call made ahead of you waits.
 */
function YourGames({ onIt, calls: yourCalls, night, byPoints, focus, league, event, sides, on, held, couchId, moment, at: atMoment, reached, beat, stamp, players }: { onIt: { leagueId: string; seasonId: string; episode: number; pick: string | null; named?: MatchupCouchGame["named"]; counted?: Record<string, number> | null; matchup?: MatchupCouchGame }[]; calls: Answer[]; night: NightRow[]; byPoints: boolean; focus: string | null; league: string; event: string; sides: Side[]; on: boolean; held: boolean; couchId: string | null; moment: number; at: AtMoment; reached: number | null; beat: number; stamp: (at: number) => string | null; players: { game: LiveGame; plays: Play[]; lines: Record<string, Stats>; here: string | null } }) {
  const myGames = useMySportsGames().data;
  const seenOf = useSeenFinals();
  // The hub's read keeps one game of yours a matchup (its scores strip); the matchup's own (the chips') has every one: a game-night
  // draft beside a Call it on the same game had no card here (lane 6 part 21).
  const hub = (myGames?.games ?? []).filter((g) => g.league === league && g.event === event);
  const mine = [...hub, ...onIt.filter((x) => !hub.some((g) => g.leagueId === x.leagueId))];
  const episodeOf = (leagueId: string) => onIt.find((x) => x.leagueId === leagueId)?.episode ?? mine.find((x) => x.leagueId === leagueId)?.episode ?? null;
  // The Players card, pinned first (W3, live-players.tsx): who's hurt, on your clock.
  const cast = usePlayersNow(players.game, players.plays, players.lines, sides);
  const seasons = [...new Set(mine.map((g) => g.seasonId))];
  // A game's card opens the game (its pick or your answer while it's open, then its table: BACKLOG 347); Back comes back here.
  const nav = useNav();
  const seasonOf = (leagueId: string) => mine.find((x) => x.leagueId === leagueId)?.seasonId ?? null;
  const reads = useSeasonsGames(seasons, on ? 30_000 : false);
  const leagues = new Set(mine.map((g) => g.leagueId));
  // Your games on it leave calls out (sports/mine.ts, BACKLOG 308): the calls come from the couch's, below.
  const games = reads.flatMap((r) => r.data?.games ?? []).filter((g) => leagues.has(g.leagueId));
  // Behind live, a categories or a team game read at your moment (lane 6 parts 43 and 58: the chips' read, the same answer), its card
  // this week so far.
  const atReads = useGamesAt(held ? momentGames(mine, games) : [], reached, event);
  const pickOf = (leagueId: string) => mine.find((g) => g.leagueId === leagueId)?.pick ?? null;
  const live = !Number.isFinite(moment);
  const at = live ? null : Math.round(moment);
  const { calls, stateOf, refetch } = useGameCalls(couchId, league, event, on, at);
  const room = useLeagueRoom(league, couchId).data;
  const me = room?.you.userId ?? null;
  // A call the chat has that the couch's games (read a minute at a time) don't yet: read them again, so it's here as it's there.
  const behind = (room?.messages ?? []).some((m) => m.event === event && m.call && !calls.some((c) => c.leagueId === m.call));
  useEffect(() => {
    if (behind) void refetch();
  }, [behind, refetch]);
  // What each call's card shows (it reads the call itself: one you're not in says it's closed only once it's tried).
  const [shown, setShown] = useState<Record<string, string>>({});
  const report = useCallback((id: string, s: string) => setShown((x) => (x[id] === s ? x : { ...x, [id]: s })), []);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 20_000);
    return () => clearInterval(t);
  }, []);
  // Where you are: now, live; your moment, behind. A call made past it hasn't happened for you yet.
  const here = live ? now : moment;
  // Yours (you're in it), and one just made you're not in yet (three minutes, as the sheet's Calls row has it): you can still call it.
  const callCards = calls.filter((g) => g.call!.at <= here && (g.you?.playing || here - g.call!.at < 3 * 60_000)).reverse();
  const isOpen = (g: (typeof calls)[number]) => (shown[g.leagueId] ?? stateOf(g.leagueId) ?? "open") === "open";
  const waiting = new Set(callCards.filter((g) => !g.you?.playing && isOpen(g)).map((g) => `c:${g.leagueId}`));
  type Card = { key: string; game?: (typeof games)[number]; call?: (typeof calls)[number] };
  const cards: Card[] = [
    ...callCards.filter(isOpen).map((c) => ({ key: `c:${c.leagueId}`, call: c })),
    ...games.map((g) => ({ key: `g:${g.leagueId}`, game: g })),
    ...callCards.filter((c) => !isOpen(c)).map((c) => ({ key: `c:${c.leagueId}`, call: c })),
  ];

  // Folded (docs/PLAN-watch-along-split.md W2, src/new/ui/fold.tsx): a call waiting on your answer opens, the rest are lines; a
  // call that's just settled and a game whose place or points just moved open themselves a while, one at a time.
  const [was, setWas] = useState<Record<string, { key: string; total: number; place: number; change: FoldChange | null }>>({});
  let nextWas: typeof was | null = null;
  for (const g of games) {
    if (!g.you || held) continue;
    const key = `${g.you.place}|${g.you.total}`;
    const w = was[g.leagueId];
    if (w?.key === key) continue;
    const delta = w ? Math.round((g.you.total - w.total) * 10) / 10 : 0;
    nextWas ??= { ...was };
    nextWas[g.leagueId] = {
      key,
      total: g.you.total,
      place: g.you.place,
      change: w ? { key, line: delta ? `${delta > 0 ? "+" : ""}${String(delta)} on this game` : g.you.place > w.place ? `Down to ${ordinalOf(g.you.place)}` : null, chip: g.you.place < w.place ? `Now ${ordinalOf(g.you.place)}` : null, plus: delta > 0 ? `+${String(delta)}` : null, from: w.total, to: g.you.total } : null,
    };
  }
  if (nextWas) setWas(nextWas);
  const changes = nextWas ?? was;
  const folds = useFolds(`${league}:${event}`, [
    // Open for a watcher with no games on it (once that's known); a status said in the game is its change.
    { id: PLAYERS, first: !!myGames && !mine.length, change: cast.change },
    ...(yourCalls.length ? [{ id: YOUR_CALLS, change: null }] : []),
    ...cards.map((c) => (c.call ? { id: c.key, waiting: waiting.has(c.key), change: (shown[c.call.leagueId] ?? stateOf(c.call.leagueId)) === "settled" ? { key: "settled" } : null } : { id: c.key, change: changes[c.game!.leagueId]?.change ?? null })),
  ]);
  // A row's door opens its game's card (the door's look: the card, not its folded line).
  // The Calls row's door opens your calls' card (lane 6 part 29: it opened the stack with no card for them).
  const doorTo = focus === "calls" && yourCalls.length ? YOUR_CALLS : focus && cards.some((c) => c.key === `g:${focus}`) ? `g:${focus}` : null;
  useEffect(() => {
    if (doorTo) folds.open(doorTo);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once a door, not on every read of the folds
  }, [doorTo]);
  // The chat's call line: its card opens here and comes into view (SportLive scrolls to it).
  useEffect(() => {
    const show = (e: Event) => folds.open(`c:${(e as CustomEvent<string>).detail}`);
    window.addEventListener(SHOW_CALL, show);
    return () => window.removeEventListener(SHOW_CALL, show);
  }, [folds]);

  const loading = mine.length > 0 && !games.length && !(reads.length && reads.every((r) => r.data));
  const draw = (card: Card) => {
    if (card.call) {
      const c = card.call.call!;
      return (
        <CallCard key={card.key} strip fold={{ folds, id: card.key }} league={league} leagueId={card.call.leagueId} couchId={couchId} sides={sides} text={c.text} by={{ name: c.by, userId: c.byId, mine: !!me && c.byId === me }} when={stamp(c.at) ?? "Pre"} at={at} beat={beat} onState={report} />
      );
    }
    // A categories or a team game behind live: its view at your moment (lane 6 parts 43 and 58), nothing in it past where you are.
    const atYou = viewAtMoment(atReads.get(card.game!.leagueId), episodeOf(card.game!.leagueId));
    const g = atYou ?? card.game!;
    const atYours = !!atYou;
    const pick = sides.find((s) => s.id === pickOf(g.leagueId)) ?? null;
    // Behind live on your own clock (lane 6 part 33, the NFL live test's bug 3): a game of picks is its table at your moment (this
    // game's points out until your clock reaches the final); a team game not read there holds its points (live's), never its faces.
    const teamGame = !!g.you?.team.length;
    const hold = held && teamGame && !atYours;
    const it = onIt.find((x) => x.leagueId === g.leagueId);
    // A one-game game's places if it ended at your moment (momentShare), live or behind.
    const share = it?.matchup ? momentShare(it.matchup, g.table, atMoment, seenOf(it.matchup), event) : null;
    // Won by weeks won (lane 6 part 50): while a week is counted, its race (this week's points so far), never the season's points.
    const race = hold ? null : weekRace(g);
    const season = race ? weeksSeason(g) : null;
    const table = race ?? ((held && !teamGame) || share ? tableAtMoment(g.table, it?.counted ?? null, atMoment.over, share) : g.table);
    const you = table.find((r) => r.you) ?? null;
    // Four, or six of more: who leads and whoever is either side of you (people-named.ts; twelve level at the top left you out of the first
    // four: lane 6 part 65).
    const near = rowsShown(table, (r) => r.you);
    const { letters, color } = gameMark(g.leagueId, g.name);
    // A team game's people on this game, in its fold line ("3 of yours on it · 4 points"), never "3 playing" (the plan's batch 7).
    const ep = episodeOf(g.leagueId);
    const names = new Set(sides.map((s) => s.name));
    const ours = ep == null ? [] : holdingsOf(g, ep).filter((h) => h.team && names.has(h.team));
    const ourPts = ours.reduce((n, h) => n + (h.points ?? 0), 0);
    const team = ours.length ? `${ours.length} of yours on it${hold ? "" : ` · ${fmt(Math.round(ourPts * 10) / 10)} ${ourPts === 1 ? "point" : "points"}`}` : null;
    // Pick a few (lane 6 part 23): your picks as the chips read them, at your moment (behind live too: your moment's lines).
    const named = namedOf(onIt.find((x) => x.leagueId === g.leagueId)?.named ?? null, g);
    const picksNow = named ? namedAnswers({ leagueId: g.leagueId, named }, atMoment) : [];
    const picksLine = named ? (namedWords(picksNow) ?? `Your ${named.mine.length} picks`) : null;
    // A game of several questions on this one (a Prop sheet; lane 6 part 38): yours across them, as the answers glance says them, the
    // settled counted only once your clock reaches the final ("Your 3 calls in", then "2 of 3 right"), never its side pick alone.
    const tally = it?.matchup?.tally ? tallyWords(it.matchup.tally, atMoment.over) : null;
    // Its calls a line each in the door (the Calls door's list), in place of a pick list for its one top player.
    const sheet = it?.matchup?.tally ? sheetAnswers(it.matchup, named, atMoment) : null;
    // A Betting pool (lane 6 part 49): your bank and your bets at your moment, each with its stake and what it did.
    const bank = it?.matchup?.bank ?? null;
    const bankNow = bank ? bankSaid(bank, atMoment) : null;
    const bets = bank ? betAnswers({ leagueId: g.leagueId, bank, named }, atMoment) : null;
    // Everyone's bank only once a bet has settled at your moment: before, it's everyone at the start.
    const banksMoved = !!bank && table.some((r) => r.total !== bank.start);
    // On its own game's live view a game is its kind ("Pick a few", "A draft 2"), never the matchup again (lane 6 part 26).
    const title = kindOf(g.name);
    // A categories game (lane 6 part 40, S4): its place and latest week in categories, never a points table it doesn't have.
    const cats = !hold ? glanceCats(g) : undefined;
    const catsSaid = cats && cats.by !== "roto" ? catsLead(cats) : null;
    // Roto (lane 6 part 41): its roto points, never a bare total ("22 roto points").
    const roto = cats?.by === "roto" ? rotoMine(g) : null;
    // Head to head by points (lane 6 part 47): the matchup ("Playing Ann · The championship"), never the season's points.
    // Held (lane 6 part 48): its matchup and season through your mark are yours ("Out of the playoffs"), the week's points aren't.
    const h2h = !g.categories && g.matchups && !g.over ? (hold ? matchLead(matchNow(g, g.table, hold), { on: true }) : matchHere(g, g.table, ep)) : null;
    const line: FoldLineProps = {
      mark: <FoldMark color={color}>{letters}</FoldMark>,
      name: title,
      fact: bankNow?.fact ?? tally ?? picksLine ?? catsSaid?.fact ?? roto?.words ?? h2h?.fact ?? (pick ? `You picked ${pick.abbr ?? pick.short}` : (team ?? `${g.players} playing`)),
      // No place before anything counts, as the chip says "–" (part 22): a week with its finals hidden is everyone at 0, never "1st".
      // Head to head's place is its record through your mark, so it stands held too (lane 6 part 48).
      // Head to head's place is its record's: none before any week is decided (lane 6 part 51: "4th of 4" by this week's picks).
      place: you && (!hold || h2h) && (h2h ? decided(g.table) : bank ? banksMoved : table.some((r) => r.total) || catsSaid) ? { big: ordinalOf(you.place), small: race ? "this week" : `of ${g.players}` } : null,
    };
    return (
      <FoldCard key={card.key} id={card.key} folds={folds} line={line} attrs={{ "data-sport-line": g.leagueId }}>
        {(f) => (
          <article data-sport-card={g.leagueId} className="relative rounded-[12px] bg-card p-4">
            {seasonOf(g.leagueId) && (
              <button type="button" data-sport-card-open aria-label={`Open ${g.name}`} onClick={() => nav.push(paths.gameOn(seasonOf(g.leagueId)!, g.leagueId, event))} className="absolute inset-0 rounded-[12px] focus-visible:outline-2 focus-visible:outline-foreground" />
            )}
            <div className="pointer-events-none relative flex items-center gap-2">
              <b className="type-head min-w-0 truncate">{title}</b>
              {f.just && <JustNow />}
              <span className="ml-auto flex flex-none items-center gap-1">
                {on && <small className="text-[12px] font-bold uppercase tracking-[.08em] text-live">Live</small>}
                {seasonOf(g.leagueId) && <ChevronRight className="size-4 self-center text-muted-foreground" aria-hidden />}
              </span>
              <span className="pointer-events-auto">
                <FoldButton onFold={f.fold} label={title} />
              </span>
            </div>
            {/* A week's Pick'em says its week, a game a line (lane 6 part 29: its table read "1st of 4", "T1" at 0 with results hidden). */}
            {/* Squares' door is its board (lane 6 part 30): the faces on their squares, the score's square ringed, the pays; never a
                table of everyone at 0. Behind live it holds itself as the page's does (useGameScore). */}
            {bank && bankNow && bets ? (
              <BankHere bank={bankNow} start={bank.start} bets={bets} league={league} you={you} tied={!!you && table.filter((r) => r.place === you.place).length > 1} players={g.players} rows={banksMoved ? near : []} />
            ) : catsSaid && cats ? (
              <CatsHere g={g} cats={cats} league={league} episode={episodeOf(g.leagueId)} />
            ) : roto && you ? (
              // Roto's door (lane 6 part 41): your place and roto points, then your place in each category over the page's strip, never
              // a bare table of totals ("You 22 · Cy 21").
              <div data-sport-card-roto className="pointer-events-none relative">
                <p className="mt-1 text-detail text-muted-foreground">
                  <b className="text-foreground">{ordinalOf(you.place)}</b> of {g.players} · {roto.words}
                </p>
                <p className="mt-3 text-body-small text-muted-foreground">Your place in each category, the season so far</p>
                <div className="mt-2">
                  <RotoStrip g={g} league={league} />
                </div>
              </div>
            ) : h2h && you ? (
              <MatchHere g={g} episode={ep} held={hold} seasonId={seasonOf(g.leagueId)} watching={event} ahead={sideAhead(atMoment)} />
            ) : g.squares && seasonOf(g.leagueId) ? (
              // Behind live on your own clock, the board at your moment (lane 6 part 32): its pays as you've reached them.
              <SquaresBoard g={g} seasonId={seasonOf(g.leagueId)!} league={league} inset moment={squaresMoment({ squares: g.squares, held }, atMoment, league)} />
            ) : (
            <WeekHere seasonId={seasonOf(g.leagueId)} leagueId={g.leagueId} watching={event} otherwise={<>
            {hold ? (
              // A categories game has no points (lane 6 part 42): this week's categories, or roto's points, wait for your final.
              <p data-sport-card-held className="mt-1 text-detail leading-snug text-muted-foreground">
                {g.categories?.by === "roto" ? "Roto points show" : g.categories ? "This week's categories show" : "Points show"} when your clock reaches the final.
              </p>
            ) : (
              // No place before anything counts (part 22): everyone at 0 is never "1st of 3".
              you && table.some((r) => r.total) && (
                <p className="mt-1 text-detail text-muted-foreground">
                  {/* A shared place says so, as the chip does (lane 6 part 44: "Tied 1st" over a card saying "1st of 3"). */}
                  <b className="text-foreground">{table.filter((r) => r.place === you.place).length > 1 ? "Tied " : ""}{ordinalOf(you.place)}</b> {race ? "this week" : `of ${g.players}`}
                  {tally ? ` · ${tally}` : pick ? ` · your call: ${pick.short}` : ""}
                </p>
              )
            )}
            <ol className={`mt-2.5 ${hold ? "hidden" : ""}`}>
              {near.map((r, i) => (
                <li key={r.playerId} data-after-skip={(i > 0 && table[table.indexOf(r) - 1] !== near[i - 1]) || undefined} className={`flex items-center relative data-[after-skip]:mt-3 gap-2.5 py-1.5 text-row ${r.you ? "font-bold" : ""}`}>
                  {i > 0 && table[table.indexOf(r) - 1] !== near[i - 1] && <SkipDots className="-top-[11px] left-[45px]" />}
                  <span className="type-num w-6 text-muted-foreground">{r.rank}</span>
                  <Avatar id={r.userId ?? r.playerId} name={r.name} size={24} />
                  <span className="min-w-0 flex-1 truncate">{r.you ? "You" : r.name}</span>
                  <span className="type-num tabular-nums">{fmt(r.total)}</span>
                </li>
              ))}
            </ol>
            {season && <p data-sport-card-season className="mt-1 text-detail text-muted-foreground">Season · {season.fact}</p>}
            </>} />
            )}
            <TeamHere g={g} episode={episodeOf(g.leagueId)} sides={sides} league={league} held={hold} lines={atMoment.lines} />
            {bank ? null : sheet ? (
              <div data-sport-card-calls className="pointer-events-none relative mt-3 border-t border-border pt-2.5">
                <p className="type-label text-muted-foreground">Your calls</p>
                <CallsList answers={sheet} league={league} />
              </div>
            ) : (
              named && <PicksHere ask={named.ask} worth={named.points} answers={picksNow} />
            )}
          </article>
        )}
      </FoldCard>
    );
  };
  // One keyed list, so a call that closes keeps its card as it moves under the games (four or more behind one line: FoldGroup).
  const drawn = cards.filter((c) => c.call).map((c) => ({ key: c.key, el: draw(c), open: isOpen(c.call!) }));
  const stack = [
    ...drawn.filter((c) => c.open).map((c) => c.el),
    <FoldGroup key="games" folds={folds} items={cards.filter((c) => c.game).map((c) => ({ id: c.key, name: c.game!.name, el: draw(c) }))} />,
    ...drawn.filter((c) => !c.open).map((c) => c.el),
  ];
  return (
    <section data-sport-cards aria-label="Players, and your games and calls on this game" className="mx-4 mt-3 flex flex-col gap-1.5">
      <FoldCard id={PLAYERS} folds={folds} line={playersLine(cast)} attrs={{ "data-players-fold": "" }}>
        {(f) => <PlayersCard league={league} game={players.game} sides={sides} now={cast} lines={players.lines} here={players.here} onFold={f.fold} just={f.just} />}
      </FoldCard>
      {yourCalls.length > 0 && <CallsHere answers={yourCalls} folds={folds} league={league} rows={night} byPoints={byPoints} />}
      {loading && <div aria-busy className="h-14 animate-pulse rounded-[12px] bg-card" />}
      {stack}
    </section>
  );
}

/** A Betting pool's card in the door (lane 6 part 49, the bank module's E size): your bank at your moment ("Bank 500 · 250 riding on 3
 *  bets", then "Bank 560 · up 60" with your place once a bet has settled), your bets a line each (the Calls list's: what each is, how
 *  it stands, its stake, then what it did), and everyone's bank only once one has moved. */
function BankHere({ bank, start, bets, league, you, tied, players, rows }: { bank: ReturnType<typeof bankSaid>; start: number; bets: Answer[]; league: string; you: { place: number } | null; tied: boolean; players: number; rows: { playerId: string; userId: string | null; name: string; total: number; rank: string; you?: boolean }[] }) {
  return (
    <div data-sport-card-bank className="pointer-events-none relative">
      <p className="mt-1 text-detail text-muted-foreground">
        {rows.length && you ? (
          <>
            <b className="text-foreground">{tied ? "Tied " : ""}{ordinalOf(you.place)}</b> of {players} · {bank.fact}
          </>
        ) : (
          <>
            <b className="text-foreground">Bank {fmt(bank.balance)}</b>
            {bank.fact.startsWith("Bank") ? bank.fact.slice(`Bank ${fmt(bank.balance)}`.length) : ` · ${bank.fact}`}
          </>
        )}
      </p>
      {bets.length > 0 && (
        <>
          <p className="mt-3 type-label text-muted-foreground">Your bets</p>
          <CallsList answers={bets} league={league} />
        </>
      )}
      {rows.length > 0 && (
        <>
          <p className="mt-3 type-label text-muted-foreground">Everyone&rsquo;s bank · started at {fmt(start)}</p>
          <ol className="mt-1">
            {rows.map((r) => (
              <li key={r.playerId} className={`flex items-center gap-2.5 py-1.5 text-row ${r.you ? "font-bold" : ""}`}>
                <span className="type-num w-6 text-muted-foreground">{r.rank}</span>
                <Avatar id={r.userId ?? r.playerId} name={r.name} size={24} />
                <span className="min-w-0 flex-1 truncate">{r.you ? "You" : r.name}</span>
                <span className="type-num tabular-nums">{fmt(r.total)}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

/** A categories game's card in the door (lane 6 part 40, S4): your place and record in categories, then your latest week, whom and how
 *  many you took, over its strip (categories.tsx, the page's: a cell a category, yours lit). While this week's games are on, this week
 *  so far in its place (lane 6 part 42: the lines so far, the engine's own pairs), never guessed. */
function CatsHere({ g, cats, league, episode }: { g: NonNullable<ReturnType<typeof useSeasonsGames>[number]["data"]>["games"][number]; cats: NonNullable<ReturnType<typeof glanceCats>>; league: string; episode: number | null }) {
  const me = g.table.find((r) => r.you);
  const mine = cats.records?.find((r) => r.you);
  // While this week's games are on (lane 6 part 42), this week as it stands, its lines so far; else your latest week played.
  const now = cats.now && me && g.categories ? nowFor(g.categories, me.playerId) : null;
  const w = now ?? (cats.week && me && g.categories ? weekFor(g.categories, me.playerId, cats.week.episode) : null);
  const said = catsLead(cats);
  return (
    <div data-sport-card-cats className="pointer-events-none relative">
      {me && mine && (
        <p className="mt-1 text-detail text-muted-foreground">
          <b className="text-foreground">{ordinalOf(me.place)}</b> of {g.players} · {recordWords(cats, mine)}
        </p>
      )}
      {w && said ? (
        <>
          <p className="mt-3 text-body-small">
            <span className="text-muted-foreground">{now ? "This week so far" : episode != null && cats.week!.episode === episode - 1 ? "Last week" : "Your latest week"}: </span>
            <b className="font-semibold">{said.fact}</b>
          </p>
          <div className="mt-2">
            <CategoryStrip league={league} cells={w.cats} />
          </div>
          {/* The season's last week (lane 6 part 45): what it asks of you, under the week as it stands. */}
          {now && cats.stake && (
            <p data-cats-stake className="mt-2.5 text-body-small">
              <span className="text-muted-foreground">Final week: </span>
              <b className="font-semibold">{stakeWords(cats.stake, cats.n)}</b>
            </p>
          )}
        </>
      ) : (
        <p className="mt-2 text-detail text-muted-foreground">No week played yet.</p>
      )}
    </div>
  );
}

/** Whether any head-to-head week is decided (a seat has a win, loss or tie): before, no place is said. */
const decided = (table: { record?: { wins: number; losses: number; ties: number } | null }[]) => table.some((r) => !!r.record && r.record.wins + r.record.losses + r.record.ties > 0);

/** A head to head season's card in the door (lane 6 part 47, S3): your place and record, then this week's matchup under its round
 *  ("The championship"), each side's points as it's played; out of the playoffs, who plays for it; the table by record, never the
 *  season's points (a Season league's door listed "Ann 531.1 · You 449.1" while Bo led the title game). A lineup's week decided (lane 6
 *  part 58; `episode`: the watched game's), its result and both totals, never next week's pair. */
function MatchHere({ g, episode = null, held = false, seasonId = null, watching = null, ahead = null }: { episode?: number | null; g: NonNullable<ReturnType<typeof useSeasonsGames>[number]["data"]>["games"][number]; held?: boolean; seasonId?: string | null; watching?: string | null; ahead?: string | null }) {
  const m = matchNow(g, g.table, held);
  const me = g.table.find((r) => r.you);
  const mv = g.matchups;
  // A head-to-head pick'em's week (WeekHere's own read, shared): its last game's day is when the first week ends (part 54).
  const pickem = g.table.some((r) => r.team?.length) ? null : seasonId;
  const week = mv?.next?.episode ?? null;
  const slate = slateQuestion(useGameQuestions(pickem, g.leagueId, week, !!pickem).data?.questions);
  const now = useNow();
  if (!me || !mv) return null;
  const lastStart = (slate?.games ?? []).map((x) => x.startsAt).filter((x): x is string => !!x).sort().at(-1) ?? null;
  // Its last game begun before today: the week is over and its results wait (held at your mark), so no day to say.
  const ended = !!lastStart && dayOf(lastStart, now) !== "Today" && Date.parse(lastStart) < now;
  const rec = (r: (typeof g.table)[number]) => (r.record ? `${r.record.wins}–${r.record.losses}${r.record.ties ? `–${r.record.ties}` : ""}` : "");
  const l = m.match?.last;
  const done = !held && !mv.right && l && l.episode === episode && l.points != null && l.theirs != null ? { you: l.points, them: l.theirs, round: l.round } : null;
  const themId = done ? mv.last!.opponent : (mv.next?.opponent ?? null);
  const them = themId ? (g.table.find((r) => r.playerId === themId) ?? null) : null;
  const roundNow = done ? done.round : m.match?.round;
  const round = roundNow === "Final" ? "The championship" : (roundNow ?? (done ? `Week ${episode}` : mv.next ? `Week ${mv.next.episode}` : null));
  const live = done ?? m.live;
  const po = mv.playoffs;
  const titled = po?.seeds && m.match?.out ? po.seeds.map((id) => g.table.find((r) => r.playerId === id)?.name.split(" ")[0]).filter(Boolean) : [];
  const recordOf = (r: (typeof g.table)[number]) => (r.record ? `${r.record.wins} ${r.record.wins === 1 ? "win" : "wins"}, ${r.record.losses} ${r.record.losses === 1 ? "loss" : "losses"}${r.record.ties ? `, ${r.record.ties} tied` : ""}` : "");
  return (
    <div data-sport-card-match className="pointer-events-none relative">
      {/* No place before any week is decided (lane 6 part 51: "1st of 4 · 0 wins, 0 losses"); then when the record starts, the first
          week's last game's day (part 54: "No week decided yet" over "Week 12 · Down 2 to Sam" read as a contradiction). */}
      <p data-sport-card-record className="mt-1 text-detail text-muted-foreground">
        {decided(g.table) ? (
          <>
            <b className="text-foreground">{ordinalOf(me.place)}</b> of {g.players} · {recordOf(me)}
          </>
        ) : (
          recordStarts(round ?? "the first week", lastStart ? dayOf(lastStart, now) : null, ended)
        )}
      </p>
      {m.match?.out && !done ? (
        <p className="mt-3 text-body-small">
          <span className="text-muted-foreground">Out of the playoffs</span>
          {po?.rounds === 1 && titled.length === 2 ? <b className="font-semibold"> · {titled.join(" and ")} play for the title</b> : null}
        </p>
      ) : them && round ? (
        <>
          <p className="mt-3 type-label text-muted-foreground">
            {round}
            {done ? ` · ${done.you > done.them ? `You beat ${them.name.split(" ")[0]}` : done.you < done.them ? `${them.name.split(" ")[0]} beat you` : `You and ${them.name.split(" ")[0]} tied`}` : ""}
          </p>
          {/* A head-to-head pick'em (lane 6 part 51): the week's games against this week's opponent, their pick on each (WeekHere), never
              each side's record where the week's score goes ("You 0-0 · Sam 0-0"). A game with a team (a lineup's) draws the two sides. */}
          <WeekHere seasonId={pickem} leagueId={g.leagueId} watching={watching} ahead={ahead} against={{ id: them.playerId, name: them.name, userId: them.userId ?? null }} you={{ id: me.playerId, name: me.name, userId: me.userId ?? null }} episode={week} otherwise={<>
          <ol className="mt-1">
            {[
              { r: me, pts: live?.you ?? null },
              { r: them, pts: live?.them ?? null },
            ].map(({ r, pts }) => (
              <li key={r.playerId} className={`flex items-center gap-2.5 py-1.5 text-row ${r.you ? "font-bold" : ""}`}>
                <Avatar id={r.userId ?? r.playerId} name={r.name} size={24} />
                <span className="min-w-0 flex-1 truncate">{r.you ? "You" : r.name}</span>
                <span className="type-num tabular-nums">{pts == null ? rec(r) : fmt(pts)}</span>
              </li>
            ))}
          </ol>
          {/* Held, the two sides by record, and when the week's points come (lane 6 part 48). */}
          {held && <p data-sport-card-held className="mt-1 text-detail leading-snug text-muted-foreground">Points show when your clock reaches the final.</p>}
          </>} />
        </>
      ) : null}
      <p className="mt-3 type-label text-muted-foreground">The season</p>
      <ol className="mt-1">
        {g.table.map((r) => (
          <li key={r.playerId} className={`flex items-center gap-2.5 py-1 text-detail ${r.you ? "font-bold" : ""}`}>
            <span className="type-num w-6 text-muted-foreground">{decided(g.table) ? r.place : ""}</span>
            <span className="min-w-0 flex-1 truncate">{r.you ? "You" : r.name}</span>
            <span className="type-num tabular-nums">{rec(r)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Yours on this game in a team game (a game-night draft, best ball: lane 6 part 21): each of your players on either side, their face,
 *  surname and number, the stats that scored most so far and their points; best ball's that count ticked. Behind live on your own
 *  clock, who they are alone (their points are the live game's). `bare`: inside a card that draws its own edge (on-this-game.tsx), where
 *  `none` says there's nobody. */
export function TeamHere({ bare = false, none = null, g, episode, sides, league, held, lines }: { bare?: boolean; none?: string | null; g: NonNullable<ReturnType<typeof useSeasonsGames>[number]["data"]>["games"][number]; episode: number | null; sides: Side[]; league: string; held: boolean; lines: Record<string, Stats> }) {
  const names = new Set(sides.map((s) => s.name));
  const team = episode == null ? [] : holdingsOf(g, episode).filter((h) => h.team && names.has(h.team)).sort((a, b) => Number(!!a.bench) - Number(!!b.bench));
  if (!team.length) return none && sides.length ? <p className="pt-3 text-detail text-muted-foreground">{none}</p> : null;
  return (
    <div data-sport-card-team className={`pointer-events-none relative pt-2.5 ${bare ? "" : "mt-3 border-t border-border"}`}>
      <p className="type-label text-muted-foreground">Yours on this game</p>
      <ul className="mt-1">
        {team.map((h) => (
          <li key={h.id} data-team-here={h.id} className="flex items-center gap-2.5 py-1.5">
            <Face src={h.photo} name={h.name} aria-hidden alt="" className="size-8 flex-none rounded-full bg-secondary text-detail" />
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="flex min-w-0 items-center gap-1 text-row font-semibold">
                <span className="truncate">{castName({ name: h.name, role: h.role ?? "P", last: h.last }, { cast: team })}</span>
                {h.number && <span className="type-num text-detail font-normal text-muted-foreground">#{h.number}</span>}
              </span>
              {(() => {
                // Played so far: whether they count (best ball) and the stats that scored; behind live, their stat line at your moment
                // (lane 6 part 33: never live's); no line yet, who they are ("RB · NYJ").
                const side = sides.find((x) => x.name === h.team);
                const who = [h.role, side?.abbr ?? side?.short].filter(Boolean).join(" · ");
                // Live or behind, yards and touchdowns lead (box-words.ts leadLine, lane 6 part 47), so the two read alike.
                const line = held ? (lineAt(h.id, lines, league) ?? who) : [h.bench ? "Bench" : h.counts ? "Counts" : h.counts === false ? "Just missed" : null, h.stats?.length ? leadLine(h.stats, league) : null].filter(Boolean).join(" · ") || who;
                return line ? (
                  <span className="flex min-w-0 items-center gap-1 text-detail text-muted-foreground">
                    {!held && h.counts && <Check className="size-3 flex-none text-good" strokeWidth={3} aria-label="Counts" />}
                    <span className="truncate">{line}</span>
                  </span>
                ) : null;
              })()}
            </span>
            {!held && <b className={`type-num flex-none tabular-nums ${h.bench ? "text-muted-foreground" : ""}`}>{h.points == null ? "–" : fmt(h.points)}</b>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Your picks on this game in Pick a few (lane 6 part 23): each one's face, surname and number, their stat so far at your moment and
 *  its rank ("88 yds · 1st"), ticked once right and faded once not: the row's chips, a line each, under the question and its worth. */
function PicksHere({ ask, worth, answers }: { ask: string; worth: number; answers: Answer[] }) {
  return (
    <div data-sport-card-picks className="pointer-events-none relative mt-3 border-t border-border pt-2.5">
      <p className="type-label text-muted-foreground">Your picks</p>
      <p className="mt-0.5 text-detail leading-snug text-muted-foreground">
        {ask.replace(/^Pick \w+: /, "").replace(/^./, (c) => c.toUpperCase())} {worth} {worth === 1 ? "point" : "points"} each.
      </p>
      <ul className="mt-1">
        {answers.map((a) => (
          <li key={a.key} data-pick-here={a.key} data-pick-state={a.state ?? undefined} className={`flex items-center gap-2.5 py-1.5 ${a.state === "wrong" ? "opacity-55" : ""}`}>
            {a.mark && "photo" in a.mark && <Face src={a.mark.photo} name={a.mark.name} aria-hidden alt="" className="size-8 flex-none rounded-full bg-secondary text-detail" />}
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="flex min-w-0 items-center gap-1 text-row font-semibold">
                <span className="truncate">{a.person?.name ?? a.label}</span>
                {a.person?.number && <span className="type-num text-detail font-normal text-muted-foreground">#{a.person.number}</span>}
              </span>
              {a.second && <span className="truncate text-detail tabular-nums text-muted-foreground">{a.second}</span>}
            </span>
            {a.state === "right" ? <b className="type-num flex-none text-good">+{worth}</b> : a.state === "wrong" ? <b className="type-num flex-none text-muted-foreground">–</b> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Your calls on this game (the Calls row's door: lane 6 part 29, live-line's expander): each one, what it answers and how it stands at
 *  your moment, a total's progress toward its line drawn as a bar (yours white, green once it's come true; an Under's the room it has
 *  left, emptying as the total climbs: lane 6 part 30); ticked once right, faded
 *  once not. Folded, how many came true, else how many there are. The chips' answers, so the two never disagree. */
function CallsHere({ answers, folds, league, rows = [], byPoints = false }: { answers: Answer[]; folds: ReturnType<typeof useFolds>; league: string; /** The night's count so far, everyone's: by points, the table. */ rows?: NightRow[]; byPoints?: boolean }) {
  const decided = answers.filter((a) => a.state);
  const right = decided.filter((a) => a.state === "right").length;
  // A half tied counts neither way and has nothing left to settle.
  const open = answers.filter((a) => !a.state && !a.off).length;
  const fact = decided.length ? `${right} of ${decided.length} right${open ? ` · ${open} to settle` : ""}` : `${answers.length} on this game`;
  const { letters, color } = gameMark(YOUR_CALLS, "Your calls");
  return (
    <FoldCard id={YOUR_CALLS} folds={folds} line={{ mark: <FoldMark color={color}>{letters}</FoldMark>, name: "Your calls", fact }} attrs={{ "data-sport-yours-calls": "" }}>
      {(f) => (
        <article data-sport-calls-card className="relative rounded-[12px] bg-card p-4">
          <div className="flex items-center gap-2">
            <b className="type-head min-w-0 truncate">Your calls</b>
            {f.just && <JustNow />}
            <span className="ml-auto">
              <FoldButton onFold={f.fold} label="Your calls" />
            </span>
          </div>
          <p className="mt-1 text-detail text-muted-foreground">{fact}</p>
          {byPoints ? (
            <div className="mt-2 border-b border-border pb-2">
              <NightTable rows={rows} />
            </div>
          ) : (
            rows.length > 1 && (
              <div className="-mx-3 mt-1.5 [&>p]:mb-0">
                <CallTally rows={rows.map((r) => ({ ...r, points: r.right }))} />
              </div>
            )
          )}
          <CallsList answers={answers} league={league} />
        </article>
      )}
    </FoldCard>
  );
}

/** Your calls on this game, a line each (CallsHere's and a sheet's card: lane 6 part 38): its mark, what it answers and how it stands at
 *  your moment, a total's bar toward its line; ticked once right, faded once not. */
function CallsList({ answers, league }: { answers: Answer[]; league: string }) {
  return (
    <ul className="mt-1.5">
      {answers.map((a) => (
        <li key={a.key} data-call-here={a.key} data-call-state={a.state ?? undefined} className={`flex items-center gap-2.5 py-1.5 ${a.state === "wrong" ? "opacity-55" : ""}`}>
          {a.mark && "team" in a.mark ? (
            <TeamMark abbr={a.mark.team.abbr} color={a.mark.team.color} size="xs" team={`team:${league}:${a.mark.team.id}`} className="!size-8" />
          ) : a.mark ? (
            <Face src={a.mark.photo} name={a.mark.name} aria-hidden alt="" className="size-8 flex-none rounded-full bg-secondary text-detail" />
          ) : (
            <span aria-hidden className="grid size-8 flex-none place-items-center rounded-[4px] bg-secondary text-detail font-bold">
              {a.glyph ?? "O/U"}
            </span>
          )}
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="flex min-w-0 items-center gap-1 text-row font-semibold">
              <span className="truncate">{a.person?.name ?? a.label}</span>
              {a.person?.number && <span className="type-num text-detail font-normal text-muted-foreground">#{a.person.number}</span>}
            </span>
            <span className="truncate text-detail tabular-nums text-muted-foreground">{[a.about, a.second].filter(Boolean).join(" · ")}</span>
            {a.toward && (
              <span aria-hidden data-call-toward className="relative mt-1.5 block h-1 overflow-hidden rounded-full bg-secondary">
                <span className={`absolute inset-y-0 left-0 rounded-full ${a.state === "right" ? "bg-good" : "bg-foreground"}`} style={{ width: `${a.toward.under ? Math.max(0, ((a.toward.line - a.toward.now) / a.toward.line) * 100) : Math.min(100, (a.toward.now / a.toward.line) * 100)}%` }} />
              </span>
            )}
          </span>
          {a.points ? (
            <b className={`type-num flex-none text-num-row ${a.points.won ? "text-good" : "text-muted-foreground"}`}>{a.points.text}</b>
          ) : a.stake ? (
            // A bet (lane 6 part 49): its stake while open, then what it did to the bank.
            <b className={`type-num flex-none tabular-nums ${a.state === "right" ? "text-good" : "text-muted-foreground"}`}>
              {a.state === "right" ? `+${fmt(a.stake.net)}` : a.state === "wrong" ? `−${fmt(a.stake.on)}` : <span className="font-normal">{fmt(a.stake.on)} on</span>}
            </b>
          ) : a.state === "right" ? <Check className="size-4 flex-none text-good" strokeWidth={3} aria-hidden /> : a.state === "wrong" ? <b className="type-num flex-none text-muted-foreground">–</b> : null}
        </li>
      ))}
    </ul>
  );
}

/** At the final (the recap): your calls as the stack has them, each ticked or faded (lane 6 part 30: the Calls row's door opened
 *  nothing once the clock reached the end); folded "Your calls · 4 of 6 right", the door opens it. */
function CallsAtEnd({ answers, rows, league, event, open }: { answers: Answer[]; /** The night's table, by points. */ rows: NightRow[]; league: string; event: string; open: boolean }) {
  const folds = useFolds(`${league}:${event}:end`, [{ id: YOUR_CALLS, change: null }]);
  useEffect(() => {
    if (open) folds.open(YOUR_CALLS);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once a door, not on every read of the folds
  }, [open]);
  return (
    <div className="mx-4 mt-2">
      <CallsHere answers={answers} folds={folds} league={league} rows={rows} byPoints={rows.length > 0} />
    </div>
  );
}

/** The Players card's id in the fold stack. */
const PLAYERS = "players";
/** Your calls' card's id there. */
const YOUR_CALLS = "yours-calls";
const ordinalOf = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const fmt = (n: number) => (Number.isInteger(n) ? n : Math.round(n * 10) / 10).toLocaleString("en-US");

/** Where in the game you were when you said something (your own clock's moment), kept for the visit: yours show at it. */
const saidAtMoment = new Map<string, number>();

type ChatItem =
  | { kind: "couch"; id: string; at: number; name: string; userId: string | null; text: string; mine: boolean; fresh: boolean; call: string | null }
  | { kind: "reddit"; id: string; at: number; c: RedditComment; fresh: boolean };

/**
 * The chat under the game (the user, 2026-11-29: "instead of React it's Chat"): the couch's messages, always on, each on a plate
 * with the person's face and name, and Reddit's game threads between them, one timeline in game-time order, newest at the
 * bottom, all held to your moment. Yours sit on the right, stamped where you were. Under it the input, with a filter (swearing,
 * Reddit on or off, whose threads; a dot while something's left out) and the game's live calls, shown and disabled until they
 * exist (A15, BACKLOG 179: "Coming soon").
 */
function LiveChat(p: {
  league: string;
  event: string;
  eventAt: string | null;
  name: string;
  couchId: string | null;
  reddit: { threads: ThreadInUse[]; subs: string[]; comments: RedditComment[] } | undefined;
  live: boolean;
  /** Your moment now (Infinity live). */
  moment: number;
  momentAt: (pool: RedditComment[], wall: number) => number;
  scored: number;
  /** Setting where you are: nothing new comes, and the chat's out of sight (it could be ahead of your screen). */
  paused: boolean;
  stamp: (at: number) => string | null;
  /** Where the game is at your moment ("Q2 12:30"), for the input's words. */
  where: string | null;
  /** The game's over at your moment (the empty chat says so). */
  over: boolean;
  above?: React.ReactNode;
  /** The calls that come up during the game: the one that's up, hung over the top of the chat (midgame/midgame.tsx), their switch in the
   *  filter, the night's count once it's over (the chip has yours till then), and a tap on it (your calls). */
  mid: Midgame;
  tally: NightRow[];
  /** By points, else by right calls. */
  byPoints: boolean;
  onCalls: () => void;
  /** The game's sides, for a call's card (step 5). */
  sides: Side[];
  /** Its players' surnames, covered in Reddit's comments when you've chosen to hide names (useNameCover). */
  names: string[];
  /** The overview's split (wa-overview-shape.md): its stops, the top and its pinned overview and people row (measured, so the seam
   *  never cuts a row), the seam's words for where it is, and a drag (which ends a door's look). */
  overview: { stops: ReturnType<typeof useStops>; top: React.RefObject<HTMLDivElement | null>; over: React.RefObject<HTMLDivElement | null>; row: React.RefObject<HTMLDivElement | null>; text: string; onDrag: () => void };
}) {
  const room = useLeagueRoom(p.league, p.couchId).data;
  // A thread pasted for the game (/api/reddit/pick): the same teams and start the threads are read by.
  const redditPick = useRedditPick({ league: p.league, teams: p.sides.map((x) => x.abbr ?? "").filter(Boolean), at: p.eventAt ?? "" });
  // The calls on this game (step 5): each a card in the line.
  const callIds = new Set((room?.messages ?? []).filter((m) => m.event === p.event && m.call).map((m) => m.call as string));
  const couchGames = useCouchGames(p.couchId, !!p.couchId && callIds.size > 0, { calls: true }).data?.games ?? [];
  const callsIn = couchGames.filter((g) => callIds.has(g.leagueId) && g.you?.playing && g.seasonId).map((g) => ({ seasonId: g.seasonId as string, leagueId: g.leagueId }));
  // Read again as they play out: the strip, the count and the plate share these reads.
  useGamesQuestions(callsIn, 20_000);
  // Which calls the strip holds (YourGames' rule: yours, or one made in the last 3 minutes at your moment): the chat's line asks you to
  // answer only those (round 20: a call closed long before still said Answer).
  const [nowT, setNowT] = useState(0);
  useEffect(() => {
    const tick = () => setNowT(Date.now());
    tick();
    const t = setInterval(tick, 20_000);
    return () => clearInterval(t);
  }, []);
  const hereT = p.live || !Number.isFinite(p.moment) ? nowT : p.moment;
  const stripCalls = new Set(couchGames.filter((g) => g.call && callIds.has(g.leagueId) && g.call.at <= hereT && (g.you?.playing || hereT - g.call.at < 3 * 60_000)).map((g) => g.leagueId));
  const act = useRoomActions(p.league, p.couchId);
  const text = useRedditText();
  const cover = useNameCover(p.names);
  const profile = useProfile().data;
  const afterProfile = useAfterProfile();
  const [swearBusy, setSwearBusy] = useState(false);
  const [hiddenSides, toggleSide] = useRedditSides(p.event);
  const [off, toggleOff] = useRedditOff(p.event);
  const [said, setSaid] = useState<RedditComment[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<"filter" | null>(null);
  const { setPanel: panelUp } = p.mid;
  useEffect(() => panelUp(panel != null), [panel, panelUp]);
  const subs = [...new Set((p.reddit?.threads ?? []).map((t) => t.sub))];
  const pool = !p.reddit || off || p.paused ? [] : p.reddit.comments.filter((c) => !hiddenSides.includes(c.sub));
  useRedditPacer({ pool, live: p.live, moment: p.momentAt, scored: p.scored, said, delay: redditDelay, onSay: (c) => setSaid((x) => [...x, c].slice(-120)) });

  // What's arrived since the chat opened rises in; what was there when it opened doesn't.
  const [openedAt] = useState(() => Date.now());
  const me = room?.you.userId ?? null;
  const items: ChatItem[] = [];
  for (const m of room?.messages ?? []) {
    if (m.event !== p.event) continue;
    const mine = !!me && m.userId === me;
    // Where it was said in the game: its author's moment when they were behind live (kept with it), else when it was sent.
    const at = saidAtMoment.get(m.id) ?? m.moment ?? Date.parse(m.at);
    // Someone else's waits for your moment (said when they were there or later); yours are always yours.
    if (!mine && !p.live && at > p.moment) continue;
    items.push({ kind: "couch", id: m.id, at, name: m.name, userId: m.userId, text: m.text, mine, fresh: Date.parse(m.at) > openedAt, call: m.call ?? null });
  }
  // Reddit's too: one said while you were live is out of sight once you've set your place earlier in the game.
  if (!off) for (const c of said) if (!hiddenSides.includes(c.sub) && (p.live || c.at <= p.moment)) items.push({ kind: "reddit", id: c.id, at: c.at, c, fresh: true });
  items.sort((a, b) => a.at - b.at);

  // Held at the bottom while you're there; read back and it stays put, with a way down when something new comes.
  const chat = useChatScroll(items.length);
  // The top sized from its stop: the overview's own measured height (without its people row at compact), or open's share.
  const sp = p.overview.stops;
  const lay = useStopLayout({ top: p.overview.top, pane: chat.pane, over: p.overview.over, row: p.overview.row, stop: sp.stop, nonce: sp.nonce, pad: 6, on: true });

  const send = async () => {
    const t = draft.trim();
    if (!t || busy || !p.couchId) return;
    setBusy(true);
    try {
      const line = await act.post(t, undefined, { event: p.event, eventAt: p.eventAt, eventName: p.name, moment: !p.live && Number.isFinite(p.moment) ? Math.round(p.moment) : null });
      if (!p.live && Number.isFinite(p.moment)) saidAtMoment.set(line.id, p.moment);
      setDraft("");
      chat.toBottom();
    } catch (e) {
      // Kept in the box to send again, and said (it failed without a word: round 19).
      const msg = (e as Error).message;
      toast.quiet(/fetch|network|failed/i.test(msg) || !msg ? "Didn't send. Try again." : msg);
    } finally {
      setBusy(false);
    }
  };
  const filtered = off || hiddenSides.length > 0;
  // The second round's two ways for the talk, on this machine only (docs/design-round/watch-along-2/).
  const lab = useWatchLab();
  const tidy = lab;
  const follows = useYourTeams().data;
  const shownSwearing = profile?.redditSwearing === true;

  return (
    <>
      <Seam
        split={typeof sp.stop === "number" ? sp.stop : 0.3}
        onKeep={(v, px) => {
          p.overview.onDrag();
          sp.keep(lay.settle(v, px));
        }}
        chat={chat}
        stops={{
          text: p.overview.text,
          reset: () => sp.keep("reference"),
          step: (dir) => sp.keep(dir < 0 ? (sp.stop === "reference" ? "compact" : typeof sp.stop === "number" ? "reference" : "compact") : sp.stop === "compact" ? "reference" : 0.6),
          home: () => sp.keep("compact"),
          end: () => sp.keep(0.8),
        }}
      />
      {lab ? (
        <LabChat
          threads={p.reddit?.threads ?? []}
          subs={p.reddit?.subs ?? []}
          ready={!!p.reddit}
          asOf={p.live || !Number.isFinite(p.moment) ? null : p.moment}
          tints={Object.fromEntries(p.sides.flatMap((x) => { const s = subredditOf(p.league, x.abbr); return s ? [[s.toLowerCase(), x.color]] : []; }))}
          mine={(() => { const t = follows?.teams.find((x) => p.sides.some((q) => q.id === x.id)); return t ? subredditOf(p.league, t.abbreviation) : null; })()}
          pane={chat.pane}
          text={text}
          cover={cover}
          here={[...new Map((room?.messages ?? []).filter((x) => x.event === p.event && x.userId && x.userId !== me).map((x) => [x.userId!, { id: x.userId!, name: x.name, where: "", state: "with" as const }])).values()]}
          over={p.mid.here ? <MidPlate mid={p.mid} sides={p.sides} league={p.league} onCalls={p.onCalls} /> : null}
          items={items.map((it): LabItem => {
            const when = p.stamp(it.at) ?? "Pre";
            if (it.kind === "reddit") return { key: `r:${it.id}`, when, fresh: it.fresh, reddit: it.c };
            if (it.call)
              return {
                key: `c:${it.id}`,
                when,
                fresh: it.fresh,
                node: (
                  <li key={`c:${it.id}`} data-chat-call>
                    <CallCard league={p.league} leagueId={it.call} couchId={p.couchId} sides={p.sides} text={it.text} by={{ name: it.name, userId: it.userId, mine: it.mine }} when={when} at={p.live || !Number.isFinite(p.moment) ? null : Math.round(p.moment)} line={{ onShow: showCall, inStrip: stripCalls.has(it.call) }} />
                  </li>
                ),
              };
            return { key: `c:${it.id}`, when, fresh: it.fresh, person: { id: it.userId ?? it.id, name: it.name, mine: it.mine, body: it.text, said: nowT - Math.max(0, items[items.length - 1].at - it.at) } };
          })}
        />
      ) : (
      <ChatPane chat={chat} split={null} paused={p.paused} over={p.mid.here ? <MidPlate mid={p.mid} sides={p.sides} league={p.league} onCalls={p.onCalls} /> : null} attrs={{ "data-sport-chat": true }}>
        {!items.length && (
          <li data-sport-chat-empty className="px-1 pb-1 text-detail leading-snug text-muted-foreground">
            {p.over
              ? p.couchId
                ? "Nobody chatted during this one. You still can."
                : "No Reddit thread was kept for this game."
              : p.couchId
                ? "Your couch's messages and Reddit's game threads show here as the game reaches you."
                : "Reddit's game threads show here as the game reaches you."}
            {p.live && !subs.length && p.reddit?.subs[0] && !off && (
              <a
                data-reddit-open={p.reddit.subs[0]}
                href={`https://www.reddit.com/r/${p.reddit.subs[0]}/search/?q=${encodeURIComponent('title:"game thread"')}&restrict_sr=1&sort=new`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 flex h-11 items-center gap-2 font-semibold text-foreground"
              >
                <ExternalLink className="size-4" aria-hidden />
                Open the r/{p.reddit.subs[0]} game thread
              </a>
            )}
          </li>
        )}
        {items.map((it, i) => {
          const when = p.stamp(it.at) ?? "Pre";
          const before = items[i - 1];
          if (it.kind === "reddit") return <RedditChatLine key={`r:${it.id}`} c={it.c} when={when} text={text} fresh={it.fresh} run={before?.kind === "reddit" && before.c.sub === it.c.sub} cover={cover} />;
          // A call (step 5): its line, at the game's time it was made.
          if (it.call) {
            return (
              <li key={`c:${it.id}`} data-chat-call className={`grid grid-cols-[50px_1fr] gap-2 ${it.fresh ? "motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]" : ""}`}>
                <span className="type-num pt-[3px] text-[12px] text-muted-foreground">{when}</span>
                <CallCard league={p.league} leagueId={it.call} couchId={p.couchId} sides={p.sides} text={it.text} by={{ name: it.name, userId: it.userId, mine: it.mine }} when={when} at={p.live || !Number.isFinite(p.moment) ? null : Math.round(p.moment)} line={{ onShow: showCall, inStrip: stripCalls.has(it.call) }} />
              </li>
            );
          }
          if (it.mine) return <MyBubble key={`c:${it.id}`} when={when} fresh={it.fresh}>{it.text}</MyBubble>;
          return (
            <CouchPlate key={`c:${it.id}`} userId={it.userId ?? it.id} name={it.name} when={when} fresh={it.fresh}>
              {it.text}
            </CouchPlate>
          );
        })}
      </ChatPane>
      )}

      {p.above}
      {p.byPoints ? <CallTally label="Tonight:" rows={topOf(p.tally).map((r) => ({ ...r, points: r.bank ?? 0 }))} /> : <CallTally rows={p.tally.map((r) => ({ ...r, points: r.right }))} />}

      {panel === "filter" && (
        <ChatFilterPanel place="bar" onClose={() => setPanel(null)}>
          {p.mid.here && <FilterSwitch data="prompts" label="Calls during the game" line={p.mid.asks ? "About 12 a game, only in breaks" : "Off for you · your couch's own still come"} on={p.mid.asks} onToggle={p.mid.toggle} />}
          {p.mid.priced && p.mid.asks && <FilterSwitch data="points" label="Points on calls" line={p.mid.counts ? "200 each game · 20 on a call, or half or double" : "Off for you · you still answer, for the count"} on={p.mid.counts} onToggle={p.mid.togglePoints} />}
          {profile && (
            <FilterSwitch
              data="swearing"
              label="Swearing"
              line={shownSwearing ? "Shown as written" : "Hidden: f••• for the word"}
              on={shownSwearing}
              busy={swearBusy}
              onToggle={async () => {
                setSwearBusy(true);
                try {
                  await afterProfile(await profileApi.save({ redditSwearing: !shownSwearing }));
                } finally {
                  setSwearBusy(false);
                }
              }}
            />
          )}
          <FilterSwitch data="reddit" label="Reddit's game threads" line={subs.length ? "The couch's messages always show" : "None found yet · paste a link below"} on={!off} onToggle={toggleOff} />
          {!off && <RedditPaceRow live={p.live} />}
          {!off && p.eventAt && <RedditThreads threads={p.reddit?.threads ?? []} pick={redditPick} game />}
          {!off && subs.length > 1 && (
            <div className="flex min-h-[52px] items-center justify-between gap-3">
              <b className="text-row font-semibold">Whose threads</b>
              <SideSwitch subs={subs} hidden={hiddenSides} onToggle={(s) => toggleSide(s, subs)} />
            </div>
          )}
        </ChatFilterPanel>
      )}

      {/* The input: the filter, what you say, the game's live calls (not yet), send. */}
      <form
        data-toast-floor
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className={`relative z-20 grid flex-none ${tidy ? "grid-cols-[1fr_44px]" : "grid-cols-[44px_1fr_44px_44px]"} items-center gap-2 border-t border-border bg-background px-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2`}
      >
        {tidy && <LabTidy />}
        <button type="button" hidden={tidy} data-chat-filter aria-label="What shows in the chat" aria-expanded={panel === "filter"} onClick={() => setPanel((x) => (x === "filter" ? null : "filter"))} className={`relative grid size-11 place-items-center rounded-[10px] ${panel === "filter" ? "chosen" : "bg-card"}`}>
          <SlidersHorizontal className="size-5" aria-hidden />
          {filtered && <i data-chat-filtered aria-label="Something's filtered" className="absolute right-[7px] top-[7px] size-2 rounded-full bg-chyron shadow-[0_0_0_2px_var(--card)]" />}
        </button>
        <input
          data-sport-chat-input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={!p.couchId}
          placeholder={!p.couchId ? "Chat's for a couch's games" : tidy ? "Tell your friends…" : p.where ? `Chat at ${p.where}…` : "Chat about the game…"}
          maxLength={500}
          aria-label="Chat"
          className="h-11 min-w-0 rounded-full bg-card px-4 text-body outline-none placeholder:text-muted-foreground focus:outline-1 focus:outline-foreground disabled:opacity-60"
        />
        {/* Make a game at your moment (docs/PLAN-make-a-game.md step 4: the live view's door; its calls come with step 5). */}
        <button type="button" hidden={tidy && !!draft.trim()} data-live-calls data-make-door={p.event} aria-label="Make a game on this" onClick={() => (setPanel(null), openMakeGame({ league: p.league, event: p.event }))} className="nd-press grid size-11 place-items-center rounded-full bg-card text-foreground">
          <Gamepad2 className="size-[22px]" aria-hidden />
        </button>
        <button type="submit" hidden={tidy && !draft.trim()} data-sport-chat-send aria-label="Send" disabled={!draft.trim() || busy || !p.couchId} className="grid size-11 place-items-center rounded-full bg-plate text-plate-foreground disabled:bg-card disabled:text-muted-foreground">
          <Send className="size-5" aria-hidden />
        </button>
      </form>
    </>
  );
}
