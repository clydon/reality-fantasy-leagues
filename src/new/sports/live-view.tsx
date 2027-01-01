"use client";

import { kindOf } from "@/lib/game/spans";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Clock3, Gamepad2, Send, X } from "lucide-react";
import { canPick, halfAfter, halvesOffered, newestSaid, periodsOffered } from "@/lib/sports/offered";
import { behind, clockAtMoment, live, momentAtClock, momentAtHalf, momentOf, pause, playMoment, resume, setTo, startAt, type GameClock } from "@/lib/sports/clock";
import { fullLines } from "@/lib/sports/full-lines";
import { BEHIND_EVERY_MS, EVERY_MS, LiveGame } from "@/lib/sports/live";
import { CatchingUp, OLD, STEP } from "./catching-up";
import { liveNflClock, nflSeconds } from "@/lib/sports/nfl-clock";
import { estimateNbaClock, nbaSeconds } from "@/lib/sports/nba-clock";
import { type GameState, type Play, type Stats } from "@/lib/sports/sport";
import { useOnGame, useYourTeams, readReddit, useCouchGames, useGameQuestions, useGamesQuestions, redditWindow, useCouchSwitch, useCurrentCouch, useHome, useLeagueRoom, roomUnsent, useMySportsGames, useKeepTalk, useRedditThread, useRedditAdded, useRoomActions, useGamesAt, useSeasonsGames, useSetRecording, useSportsRecordings, useLeftWatching, outOf } from "../data";
import { byPass, dropPass, usePass, type Pass } from "../pass";
import type { RedditComment } from "@/lib/server/reddit";
import type { GifHit, MatchupCouchGame, OpenAt, RedditPlace, RoomChat } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Layer } from "../ui/live-layer";
import { Avatar } from "../ui/bars";
import { FilterSwitch, Seam, useStops } from "../ui/live-chat";
import { ShelfPanels, UNDER, useShelf, useShelfLayout } from "../ui/shelf";
import { panelThreads, useAmount, useSilenced } from "../ui/reddit-panel";
import { useRedditPacer, useRedditTalk } from "../ui/reddit-pacer";
import { Begins, Talk, type TalkLine } from "../ui/talk";
import { Here, lastHeard, type CouchDoor, type InIt } from "../ui/here";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { lobbyTime, useElsewhere } from "./lobbies";
import { couchDoor } from "../ui/couch-door";
import { sayAlone, unsayAlone, useAloneRoom } from "./alone";
import { EndedPlate, useGameLetters, useRoomLook } from "./letters";
import { leavePass } from "./pass-return";
import { noteWaiting, stopWaiting, waitedTill } from "./in-before";
import { offsetText, PRESENT_MS } from "@/lib/game/watch-along";
import { heldNames } from "@/lib/game/said";
import { LookProvider } from "../show/people-look";
import { subredditOf } from "@/lib/sports/subreddits";
import { FoldButton, FoldCard, FoldGroup, FoldMark, JustNow, gameMark, useFolds, type FoldChange, type FoldLineProps } from "../ui/fold";
import { useWakeLock } from "../ui/keep-awake";
import { Sheet } from "../ui/sheet";
import { TimeBox } from "../ui/time-box";
import { toast } from "../ui/toast";
import { useLiveGame, useSides, clockKey, readClock, writeClock } from "./live-game";
import { TeamHere } from "./team-here";
import { useRedditText, useNameCover, surnames } from "../ui/reddit-words";
import { TeamMark } from "./parts";
import { SpotStrip, type FieldState, type Side } from "./live-strip";
import { downOf, MarkWithBall, ScoreClock } from "./score-clock";
import { clockSecs, countsDown, elapsedClock, fmt, gameTimeAt, mmss, periodSeconds, scoringOf, tvSeconds, whenOf } from "./play-words";
import { FootballLog } from "./play-log";
import { comeIn, leaveGame, readLeft, useLeftPlaces, writeLeft, type Left } from "./place";
import { forgetWith } from "@/lib/sports/lobbies";
import { useWentBack } from "../ui/page";
import { EmojiButton } from "../ui/emoji-button";
import { GifSheet } from "../ui/gif-sheet";
import { AWAY_MS, Recap, WatchFrom, WelcomeBack } from "./watch-from";
import { startMoment, viewAtMoment } from "@/lib/sports/moment-read";
import { redditDelay } from "@/lib/sports/reddit-delay";
import { cameIn, firstOf, inMinutes, type Stood } from "@/lib/talk";
import { CallCard, CallTally, useGameCalls } from "./call-card";
import { tableOf, topOf, type NightRow } from "@/lib/sports/call-points";
import { lineOn } from "@/lib/sports/quick-football";
import { PlayersCard, playersLine, playersDoor, PlayersPanel, playersAt, usePlayersNow } from "./live-players";
import { MidChip, MidPlate, MidRow, midRowOn, nextWords } from "./midgame/midgame";
import { AskedLine, CouchAsk } from "./midgame/couch-ask";
import { OftenPick } from "./midgame/night-parts";
import { NightTable, ShirtsContext, shirtsOf, Shot, Tray } from "./midgame/parts";
import { setOften } from "./midgame/switches";
import { midAnswers, nightOf, pointOf, useMidgame, type Midgame } from "./midgame/use-midgame";
import { rowsShown } from "@/lib/game/people-named";
import { SkipDots } from "../ui/parts";
import { WeekHere } from "./week-here";
import { slateQuestion } from "./slate";
import { dayOf } from "@/lib/sports/hide";
import { SquaresBoard } from "./squares";
import { openMakeGame } from "./make-open";
import { SipFoot } from "../sip/foot";
import { SipEnd } from "../sip/end";
import { openSip } from "../sip/host";
import { heardSip, sipApi, type SipPlace } from "../sip/table";
import { gameDay } from "../sip/when";
import { periodOf } from "./scorebug";
import { noteSeen, showScore, useHeldKnown, useHideSportsKnown, useNow, useScoreWaits, useShownScores } from "./scores";
import { LiveTabs, WatchStats } from "./watch-stats";
import { EndStrip, Stage } from "./end-strip";
import { useMe } from "../session";
import { useUncover, useWatching } from "../last-page";
import { useHand, useInHand, useLookInHand } from "../in-hand";
import { ON_FOR } from "@/lib/game/your-row";
import { outbox, takenOut, useOutbox } from "../outbox";
import { GameChips, YoursPanel, type ShelfDoor } from "../show/watch-overview";
import { useMatchupModel } from "./matchup/model";
import { sideAhead, tableAtMoment } from "@/lib/sports/moment-table";
import { recordSaid } from "@/lib/game/h2h/match";
import { catsLead, matchHere, matchLead, matchNow, recordStarts, recordWords, stakeWords, tallyWords, weekRace, weeksSeason } from "@/lib/sports/game-glance";
import { glanceCats, nowFor, weekFor } from "@/lib/sports/categories-view";
import { CategoryStrip, RotoStrip, rotoMine } from "./categories";
import { atYourMoment, bankSaid, betAnswers, momentGames, momentRace, momentShare, reachedAt, callAnswers, gameAnswers, gameKicker, holdingsOf, namedAnswers, namedOf, namedWords, pickedSides, sheetAnswers, SportsYoursRow, squaresMoment, squaresWords, teamAnswers, useSeenFinals, useHeldInWeek, weekHeld, weekEnded, useYourMatchupGames, yourNights, YoursLoading, type Answer, type AtMoment } from "./watch-yours";
import { StartWord } from "@/lib/sports/make-game";
import { aloud, headerWords, hereOnClock, ownLines } from "@/lib/sports/watch-header";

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

/** The overview's chips' changes: none yet for a sport (a show's rise out of its chip reads its results: watch-overview.tsx). */
const NO_CHANGES: Record<string, never> = {};

/** The watch along keeps the screen on for as long as you're watching (the user, 2026-12-21: "on the watch along the screen is
 *  always on"), as a show's does (show/watch-along.tsx): live, on your own clock, paused, or choosing where to start. */
const WATCHING = { maxMs: Infinity };
/** Once the game's over for you, half an hour more (the recap, the post-game thread), then the phone sleeps as usual. */
const AFTER = { maxMs: 30 * 60_000 };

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

export function SportLive(p: Parameters<typeof LiveGameView>[0]) {
  // The couch's people each in a colour of their own, as a show's watch along gives them (two friends came up the same purple).
  const couch = useCurrentCouch(useHome().data);
  const pass = usePass(p.event);
  const look = useRoomLook(p.league, pass ? byPass(pass) : (couch?.id ?? null), couch);
  return (
    <LookProvider look={look}>
      <LiveGameView {...p} />
    </LookProvider>
  );
}

function LiveGameView({ league, event, goLive: openLive = false, onClose: shut }: { league: string; event: string; goLive?: boolean; onClose: () => void }) {
  useHand();
  const game = useLiveGame(league, event, true);
  // A week's finals you've seen (its tally at your moment: momentShare).
  const seenOf = useSeenFinals();
  const heldIn = useHeldInWeek();
  const sides = useSides(league, game);
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  const self = useMe();
  // With the couch's switch off on it (just-me.ts) there's no couch as far as this game goes: nothing here is said to them, asked of them or read with
  // them, and what's yours alone stays on the phone (alone.ts).
  const { just: off, turn } = useCouchSwitch(couch?.id ?? null, league, event);
  // Here by somebody else's letters (pass.ts): it's their couch's, and no couch of yours is in it. `ended`: why you aren't any more, said where the talk was.
  const pass = usePass(event);
  const [ended, setEnded] = useState<{ words: string; by: Pass["by"] } | null>(null);
  const ours = pass || ended ? null : couch;
  const just = off && !pass && !ended;
  const couchId = just ? null : (ours?.id ?? null);
  // Closed, by its X or the phone's Back: out of it. The couch's pages stop having you there, nothing brings you back in as it starts, and Watch along asks who with again. (Something
  // opened from it isn't that, nor is the app closed: those come back to it.)
  const leftWatching = useLeftWatching(ours?.id ?? null, league);
  const wentOut = () => {
    leaveGame(event);
    forgetWith(event);
    stopWaiting(event);
    leftWatching(event);
  };
  useWentBack(wentOut);
  useEffect(() => comeIn(event), [event]);
  const onClose = () => (wentOut(), shut());
  /** What the talk is asked by. */
  const roomId = pass ? byPass(pass) : couchId;
  const alone = useAloneRoom(event, self);
  // Every play by default (the user, 2026-11-29); Just the scores narrows it.
  const [all, setAll] = useState(true);
  // Plays · Stats (stats-panel-intent.md, section 6): Plays first every time the view opens; the one you pick kept for the visit.
  const [tab, setTab] = useState<"plays" | "stats">("plays");
  // BACKLOG 566: your pick's white rule on the Stats tab's team doors (your games' one pick on this game, as a side), and a call
  // waiting on you said on Plays while you're on Stats (the couch's calls, the same read Your games makes).
  const yourPick = (useMySportsGames().data?.games ?? []).find((g) => g.league === league && g.event === event)?.pick ?? null;
  const yourSide = yourPick ? (sides.find((s) => [s.id, s.name, s.short, s.abbr].includes(yourPick))?.id ?? null) : null;
  const dueCalls = useGameCalls(couchId, league, event, false, null);
  // View team stats, kept open across Plays and Stats for the visit (Intent section 5).
  const statsFold = useState(false);
  const [sync, setSync] = useState(false);
  // What the football field tells the score bar: who has the ball, a side flagged, the score until the ball lands (live-strip.tsx).
  const [field, setField] = useState<FieldState | null>(null);
  // Watching it later (decisions.md 2026-11-28): a game whose score is hidden from you (watching it as if live, or Sports scores
  // hidden) runs on your own clock, chosen first; anyone else is live, and can set their clock if their stream is behind.
  const taped = useSportsRecordings();
  const recordings = taped.data?.recordings;
  const recording = !!recordings?.some((r) => r.game === event);
  const setRecording = useSetRecording();
  const waits = useScoreWaits()({ id: event, league });
  const shownSet = useShownScores();
  const hidden = recording || (waits && !shownSet.has(event));
  const key = clockKey(league, event);
  // Opened to answer a call (BACKLOG 308: the game's Calls row, the score not held): live, unless you've a clock of your own on it.
  const [kept, setKept] = useState<GameClock | null>(() => readClock(key) ?? (openLive && !hidden ? live() : null));
  // (Whether its score's held from you is only known once your switches are in, and what you've shown: a new phone, or somebody a friend's letters have just
  // brought here. Then it's live, as asked, and not a word of Watch from first.)
  const heldKnown = useHeldKnown();
  if (openLive && !kept && heldKnown && !hidden) setKept(live());
  // The split as the overview's stops (docs/design-round/wa-overview-shape.md): compact, the reference (the whole overview, the
  // default) or open; kept per person on this phone for sports. A door (the bar's Plays and Stats, the row's door, a call) widens it
  // for one look.
  const sp = useStops("sport", self.id ?? null);
  const { lost } = useOutbox();
  const widen = sp.widen;
  // The overview: your games and calls on this matchup (the matchup screen's model), the chosen chip kept per game on this phone; the
  // pinned overview and its row, measured for the stops; the part a door opened.
  const read = useMatchupModel(league, event);
  // A call made on the game is one of the Calls, never a game's chip of its own ("Call · Chiefs' next drive", "Nothing scored yet"), nor
  // its side a pick of who wins.
  const model = useMemo(() => ({ ...read, games: read.games.filter((g) => g.join.call === undefined) }), [read]);
  const topRef = useRef<HTMLDivElement>(null);
  const overRef = useRef<HTMLDivElement>(null);
  const shelfRef = useRef<HTMLDivElement>(null);
  const shelfOf = useShelf(`${league}:${event}`, event);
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
  // The look that was open as the phone closed the app: open again once there's a game to look into (in-hand.ts).
  useLookInHand({
    ready: !!game && game.asOf !== null,
    look: sp.looking ? deep : null,
    top: topRef,
    open: (part, focus) => {
      const to = part === "stats" ? "stats" : "plays";
      setTab(to);
      setDeep({ part: to, focus });
      widen(0.8);
    },
  });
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
  // Until ESPN's first answer a game reads as one to come, whatever it is: with its score held, nothing of it's drawn till then. Taken as to come,
  // its whole chat stood there, to the last word, until the answer came and Watch from took its place (2026-12-23).
  // In the room before it begins, you're there live: as it begins you just go on, whether or not its score's held from you. The room gave way to "Watch from" at the very kickoff somebody was
  // waiting for (December 24, 2026; and with scores hidden, till the 27th). It's for whoever was there: back a while after (as long as Welcome back is for), coming later, saving it to watch
  // later, or behind, it asks or stays as it is.
  const [seenPre, setSeenPre] = useState<number | null>(() => waitedTill(event));
  const [waiting, setWaiting] = useState(false);
  if (game?.status === "pre" && game.asOf != null && seenPre !== game.asOf) {
    setSeenPre(game.asOf);
    if (!waiting) setWaiting(true);
  }
  const pre = game?.status === "pre";
  useEffect(() => {
    if (pre && seenPre !== null) noteWaiting(event, seenPre);
  }, [pre, seenPre, event]);
  const inTime = !kept && game?.status === "in" && game.asOf != null && seenPre !== null && game.asOf - seenPre < AWAY_MS;
  const knowsHow = heldKnown && taped.isFetched;
  if ((waiting || inTime) && !kept && !hidden && game?.status === "in" && (knowsHow || !inTime)) setKept(live());
  /** They'd rather not, once told that a game of theirs at their own pace would count it as watched (show-ask.tsx): the one thing that's still asked. */
  const [saidNo, setSaidNo] = useState(false);
  const goesLive = inTime && knowsHow && hidden && !recording && !saidNo;
  useEffect(() => {
    if (!goesLive) return;
    let on = true;
    // (Shown, it isn't held from them any more, and they go on by the line above.)
    void showScore(event, league).then((shown) => on && !shown && setSaidNo(true));
    return () => {
      on = false;
    };
  }, [goesLive, event, league]);
  const unsure = !!game && !kept && ((hidden && game.asOf == null) || (openLive && !heldKnown) || goesLive || (inTime && !knowsHow));
  const wentOn = (waiting || seenPre !== null) && kept?.mode === "live";
  useEffect(() => {
    if (wentOn) writeClock(key, live());
  }, [wentOn, key]);
  const clock: GameClock | null = kept ?? (game?.status === "pre" && !unsure ? live() : null);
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
  // Till when it's likely on for you, so the app opened again comes back to it (last-page.tsx): by the clock alone, as a held game's end is reckoned
  // (hide.ts isOver), and as far as you're behind it. In the room with it about to begin counts; nothing once you've had its end.
  const soon = waiting && !kept && startedAt !== null && startedAt - now < 30 * 60_000;
  const till = !game || game.asOf === null || startedAt === null ? undefined : overForYou || !(kept || soon) ? null : Math.max(startedAt + ON_FOR, now + 45 * 60_000) + (clock ? (behind(clock, now) ?? 0) : 0);
  useWatching(till, sides.map((s) => s.short).join(" at "));
  useUncover(!game || game.asOf !== null || game.failures > 0);
  // What's waiting in it, counted on Watch from (never shown).
  const { data: theirs, error: refused } = useLeagueRoom(league, roomId);
  const out = pass ? outOf(refused) : null;
  const room = just ? alone : out ? undefined : theirs;
  useEffect(() => {
    if (!out || !pass) return;
    const over = () => (setEnded({ words: out.words, by: pass.by }), dropPass(event));
    // (Taken out, it's asked for two minutes more: somebody may have done it by mistake, and there's an Undo.)
    const t = setTimeout(over, out.why === "taken" ? 130_000 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each reason, however often it's said
  }, [out?.why, event]);
  const leave = () => {
    leavePass(pass!);
    // (Once the list it was tapped in has taken its own entry back off the history: ui/sheet-history.ts.)
    window.setTimeout(onClose, 60);
  };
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
  const redditPlace = { league, teams: sides.map((x) => x.abbr ?? "").filter(Boolean), names: sides.map((x) => x.short), at: game?.startsAt ? new Date(game.startsAt).toISOString() : "" };
  const redditAdded = useRedditAdded(redditPlace, ours?.id ?? null, !!redditPlace.at && redditPlace.teams.length > 0, just);
  // Coming in, or gone to another moment of it, all that's been said up to there is asked for at once (1199): a game had its last three minutes, and nothing at all till the next.
  // (On Watch from nobody's said where they are: it's asked for from the start, the likeliest, so its threads are found and being read by then.)
  const stoodAt = useRef<Stood | null>(null);
  const [openAt, setOpenAt] = useState<OpenAt | null>(null);
  const threadOn = !!game && !!redditPlace.at && redditPlace.teams.length > 0 && !!clock && !away && !sync;
  const isLive = clock?.mode === "live";
  const firstPlay = game?.plays.map(playMoment).find((x): x is number => x != null) ?? (game?.startsAt ? new Date(game.startsAt).getTime() : null);
  const begun = !!game && game.status !== "pre" && !!redditPlace.at && redditPlace.teams.length > 0;
  const clockNow = useRef({ clock, firstPlay });
  useEffect(() => {
    clockNow.current = { clock, firstPlay };
  });
  useEffect(() => {
    if (!threadOn) return;
    stoodAt.current = null;
    const look = () => {
      const { clock: c, firstPlay: first } = clockNow.current;
      if (!c) return;
      const wall = Date.now();
      const stood = { moment: isLive ? wall : momentOf(c, wall), wall };
      const late = redditDelay(isLive);
      if (cameIn(stoodAt.current, stood)) setOpenAt(isLive ? { upto: Math.floor(wall / 60_000) * 60_000, live: true } : { upto: Math.ceil(Math.max(stood.moment - late, first != null && stood.moment >= first ? first : 0) / 60_000) * 60_000 });
      stoodAt.current = stood;
    };
    look();
    const t = window.setInterval(look, 1000);
    return () => window.clearInterval(t);
  }, [threadOn, isLive]);
  const ahead = !clock && !away && begun ? { upto: Math.ceil(Date.parse(redditPlace.at) / 60_000) * 60_000 } : null;
  const reddit = useRedditThread(redditPlace, { at: threadOn ? openAt : ahead, soon: !!game && !!clock && (game.asOf == null ? !game.failures : threadOn), on: threadOn, win, every: win ? 20_000 : 10_000, added: redditAdded });
  const m = !clock ? -Infinity : clock.mode === "live" ? Infinity : momentOf(clock, now);
  /** A player nobody has a picture of is his number on his team's color (midgame/parts.tsx Shot). */
  const shirts = useMemo(() => shirtsOf(sides, game?.people, read.matchup?.sides.map((s) => s.roster)), [sides, game?.people, read.matchup]);
  // The calls that come up by themselves, and the couch's own beside them (midgame/use-midgame.ts).
  const mid = useMidgame({ league, event, game, sides, moment: away ? -Infinity : m, seen: places[event]?.seen ?? 0, now, over: endedOnClock || (!!game && clock?.mode === "live" && (game.final || game.status === "post")), drawing: !!field?.hold, paused: sync || !!away, cards: sp.looking && tab === "plays", couchId, just, meId: read.meId || null, matchup: read.matchup, made: dueCalls });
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
  const playersNow = playersAt(game, seenPlays, st.lines, sides);
  const started = game.status !== "pre";
  /** The couch's switch, before you're in (Watch from) and once you are (who's here). */
  const door = couchDoor({ couch: ours, many: (home?.couches.length ?? 0) > 1, me: self.id, told: home?.user.shareWhere !== false, just, turn: (on) => turn(on, game.status === "in") });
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
  // At the half on your own clock: Halftime, as live says it (watch-header.ts hereOnClock).
  const halfAt = game.sport.periods.regulation % 2 === 0 ? game.sport.periods.regulation / 2 : null;
  // Live: ESPN's own game clock (its scoreboard runs ahead of the last play's time, as its score does).
  const liveClock = sit?.status === "in" && sit.period != null && sit.clock ? `${periodOf(league, sit.period, false, null).short} ${clockEstimate(league, sit, last, game, now) ?? sit.clock}` : null;
  // On with no plays in and no clock to say (baseball: lane 6 part 41 read "Starting" in the 5th inning), ESPN's own words ("Top 5th").
  const here = !last ? (liveClock ?? (sit?.status === "in" ? sit.detail : null)) : synced ? hereOnClock(synced, last, halfAt, elapsedClock(league)) : (liveClock ?? whenOf(league, last));
  const over = game.final || game.status === "post";
  // The header's two words (where the game is, what your clock is doing): one rule in watch-header.ts. Nothing said until ESPN's first
  // answer is in (a game on would read "Starts soon" for a moment); before the start, the start in the sport's word, never "Live".
  const words = headerWords({
    league,
    clock,
    awayMs: away ? away.ms : null,
    asked: game.asOf != null,
    started,
    over,
    atEnd,
    startsAt: game.startsAt ? new Date(game.startsAt).toISOString() : null,
    // (Or by its last play: ESPN's own word for it comes a while after, and "Q2 0:00" stood over a field that said Halftime.)
    half: !!sit?.half || (clock?.mode === "live" && last?.kind === "end-of-half"),
    here,
    behindMs,
  });
  const { where, state: stateWord } = unsure ? { where: "", state: "" } : words;
  // What's on the screen is too old to be read as now (back after a while, or no signal): the clock's place says so, and the score and the field step back.
  const old = !unsure && !!clock && !away && started && !atEnd && game.isOld(m);
  const reg = game.sport.periods.regulation;
  const sportId = league.split("/")[0];
  const baseball = sportId === "baseball";
  const football = sportId === "football";
  const scores = scoringOf(seenPlays, sides.map((s) => s.id));
  /** The bar's parts: the game's own, and any overtime you've got to. (By each play's own, a goal late in the 3rd stood past the marker of somebody in overtime.) */
  const parts = Math.max(reg, last?.period ?? 0);
  const bar = away ? 0 : last && !atEnd ? progressOf(sportId, parts, game.plays, last) : atEnd ? 1 : 0;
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
    return halfAfter(game.plays, reg, m);
  })();
  const pitch = waitHalf ?? nextHalf;
  // Where it is live, said to somebody who isn't: nothing once that's how it's gone ("OT 3:12 now").
  const newest = newestSaid(game.plays, reg);
  const liveSaid = newest ? whenOf(league, newest) : null;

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
                couchId={couchId}
                alone={just ? alone : null}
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
            {!atEnd && <YourGames stoodOf={mid.stoodOf} onIt={matchupGames} calls={yourCalls} night={night} byPoints={byPoints} focus={deep?.focus ?? null} league={league} event={event} sides={sides} on={started && clock.mode === "live"} held={clock.mode === "synced"} couchId={couchId} moment={m} at={at} reached={reached} beat={seenPlays.length} stamp={(at) => gameTimeAt(league, game.plays, at)} players={{ game, plays: seenPlays, lines: st.lines, here: started && last ? here : null }} switches={mid.here ? <CallSwitches mid={mid} league={league} /> : null} />}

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
  // The overview (wa-overview-shape.md, "The sports twin"), pinned at the top's head while you watch: the field, never hidden, over the shelf
  // (a chip a game of yours here with your place, the Calls chip for the couch's calls on it, the players; what's open under them, each
  // answer with how it stands at your moment). Plays · Stats sit under it, a door's look away.
  const overviewOn = !!clock && !away;
  // A call just made on the game that you're not in yet (YourGames' three minutes, at your moment): the Calls chip's dot, and Answer
  // leads its row.
  const hereT = clock?.mode === "live" ? now : m;
  const waitingCall = dueCalls.calls.find((g) => !g.you?.playing && g.call!.at <= hereT && hereT - g.call!.at < 3 * 60_000 && (dueCalls.stateOf(g.leagueId) ?? "open") === "open") ?? null;
  const [right, decided] = [you?.right ?? 0, you?.of ?? 0];
  const ranked = night.filter((r) => r.place != null).length;
  // Never ahead of your bank: a win still on its way up to it would say so by the place.
  const place = byPoints && ranked > 1 && you?.place && (you.bank == null || you.bank === mid.bank) ? ordinalOf(you.place) : null;
  const callsNext = nextWords(mid);
  /** A line on the grass you've something on. */
  const askedLine = mid.running.flatMap((w) => ((yard) => (yard == null ? [] : [{ item: w.item, yard }]))(w.item.make ? lineOn(w.item.make, sides[1]?.id) : null))[0];
  /** Asked in the row, where there's no line for it: what's on it is in the Calls chip's place over it. */
  const rowBet = mid.up?.row && mid.chips && mid.chip && mid.less && mid.left > 0 ? <Tray chips={mid.chips} pile={mid.pile} left={mid.left} most={mid.most} onChip={mid.chip} onBack={mid.less} /> : null;
  // The Calls chip's place is there from the start beside your games where calls come up, so an answer has somewhere to go; with no
  // games, once there's a call to show (never the one still on its plate, so nothing moves under it).
  const onPlate = mid.up && !mid.up.leaving && mid.up.phase !== "result" ? mid.up.item?.key : null;
  const hasCalls = yourCalls.some((a) => a.key !== onPlate) || !!waitingCall || (mid.on && mid.asks && !atEnd && yourGames.length > 0);
  // The shelf (ui/shelf.tsx), under the field, which always stays: your games, your calls, the players; one open at a time over the talk.
  const doorIds = [...yourGames.map((g) => g.leagueId), ...(hasCalls ? ["calls"] : []), ...(playersNow.played.length ? ["players"] : [])];
  const shelf = shelfOf({ ids: doorIds, ask: waitingCall ? "calls" : null, ready: model.ready || !model.couchId });
  const shelfOpen = sp.looking ? null : shelf.open;
  const closeShelf = () => {
    setDeep(null);
    sp.keep("reference");
    shelf.close();
  };
  const openShelf = (id?: string) => {
    if (sp.looking) {
      setDeep(null);
      sp.unwiden();
    }
    shelf.show(id);
  };
  /** A call that's asking or telling in the row, whatever's open there. */
  const midRow = midRowOn(mid, false);
  const picked = pickedSides(model);
  const stopText = typeof sp.stop === "number" ? "Overview open" : shelf.open ? "Overview" : "Chat largest";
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
  const doors: ShelfDoor[] = playersNow.played.length ? [playersDoor(league, game, playersNow, st.lines)] : [];
  const panelOf = (id: string) => {
    if ((midRow && id === shelfOpen) || (id === "calls" && midRowOn(mid, true))) return <MidRow mid={mid} sides={sides} league={league} callsOn={id === "calls"} more={yourCalls.length - 1} onDoor={() => lookInto("plays", "calls")} onAsk={mid.reopen} onCard={answerCall} />;
    if (id === "players") return <PlayersPanel league={league} game={game} sides={sides} now={playersNow} lines={st.lines} onOpen={() => lookInto("stats")} />;
    if (id === "calls")
      return (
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
      );
    const g = yourGames.find((x) => x.leagueId === id);
    if (!g) return null;
    const m = model.games.find((x) => x.leagueId === id);
    return (
      <SportsYoursRow
        id={id}
        // Pick a few's picks say how they stand at your moment (lane 6 part 23), behind live too: they're your moment's lines. A
        // sheet's one top-player pick isn't the game (lane 6 part 38): its kicker stays the game's standing.
        // A Betting pool (lane 6 part 49): your bank's fact over a chip a bet, each at your moment.
        kicker={(m?.bank ? bankSaid(m.bank, at).fact : null) ?? (m?.tally ? null : namedWords(namedAnswers(g, at))) ?? squaresWords(g, at, league)?.kicker ?? gameKicker(g, m?.kind === "week")}
        answers={m?.bank ? betAnswers({ leagueId: id, bank: m.bank, named: g.named }, at) : m?.tally ? sheetAnswers(m, g.named, at) : [...gameAnswers(model, id, at), ...teamAnswers(g, at, league), ...namedAnswers(g, at)]}
        league={league}
        waiting={null}
        door={`Open ${g.name}`}
        onDoor={() => lookInto("plays", id)}
        onOpen={(a) => lookInto(a.opens, a.opens === "plays" ? id : null)}
        onAnswer={answerCall}
      />
    );
  };
  const yoursEl =
    !model.ready && model.couchId ? (
      <YoursLoading />
    ) : doorIds.length > 0 ? (
      <YoursPanel
        chips={<GameChips games={chipGames} calls={hasCalls ? { right, decided } : null} doors={doors} chosen={midRow && shelfOpen ? "calls" : sp.looking && deep ? (deep.part === "stats" ? "players" : (deep.focus ?? null)) : shelfOpen} onChoose={(id) => (id === shelfOpen ? closeShelf() : openShelf(id))} fresh={NO_CHANGES} waiting={!!waitingCall && !mid.up} callsFill callsMark={mid.watched || mid.points ? <MidChip w={mid.watched} sides={sides} league={league} bank={mid.points ? mid.bank : null} place={callsNext?.chip && !callsNext.nth ? place : null} /> : null} callsNext={callsNext?.chip ?? null} callsWide={mid.points} callsTag={place} callsLabel={mid.points ? `Tonight's calls. You have ${mid.bank} points${place ? `, ${place} of ${ranked}` : ""}${callsNext ? `. ${callsNext.said}` : ""}` : null} callsBet={rowBet} />}
        row={<ShelfPanels open={shelfOpen} panels={Object.fromEntries(doorIds.map((id) => [id, panelOf(id)]))} moved={shelf.moved} boxRef={shelfRef} />}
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

  const dot =
    clock?.mode === "live" && !atEnd && started && !lost && !old ? (
      <RefreshDot dot="bg-live" ring="text-live" askedAt={game.askedAt} nextAt={game.nextAt} />
    ) : clock?.mode === "synced" && !atEnd ? (
      <RefreshDot dot={clock.running ? "bg-good" : "bg-muted-foreground"} ring={clock.running ? "text-good" : "text-muted-foreground"} askedAt={game.askedAt} nextAt={game.nextAt} />
    ) : null;
  // With no signal it isn't live: the time of the last play stays, and nothing's said twice (the talk's edge has it).
  const quiet = (lost || old) && clock?.mode === "live" && !atEnd && started;
  // Football's down has the room "3 min behind" had, and beside the others' scores it ran under the home side's mark on a narrow phone, and on any past an hour: the clock's button says it, in two lines
  // ("3 min", "behind").
  const ownWords = clock?.mode === "synced" && !atEnd && !away && started && stateWord ? ownLines(stateWord) : null;

  return (
    <ShirtsContext value={shirts}>
    <Layer label={`Live: ${name}`}>
      {/* The top (Round 2m): the two sides and their scores on your clock, where the game is, and which clock you're on. (On the narrowest phones all of it
          closer together: the time ran under the home team's mark.) */}
      <header data-sport-live-top data-sport-moment={Number.isFinite(m) ? Math.round(m) : undefined} className="grid grid-cols-[44px_1fr_auto_44px] items-center gap-2 px-4 pt-2.5 max-[379px]:gap-1.5 max-[359px]:px-2.5">
        <button type="button" aria-label="Close" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-card">
          <X className="size-5" aria-hidden />
        </button>
        <div className={`flex min-w-0 items-center gap-1.5 max-[379px]:gap-1 ${STEP} ${old ? OLD : ""}`} aria-label={sides.length === 2 && scoresOpen ? `${sides[0].short} ${score[sides[0].id] ?? 0}, ${sides[1].short} ${score[sides[1].id] ?? 0}` : name}>
          {sides.map((s, i) => {
            // While a scoring play is drawn, the score it brings comes with the ball (the field holds the one before it till then).
            const mine = field?.hold?.[s.id] ?? score[s.id] ?? 0;
            const theirs = field?.hold?.[sides[1 - i]?.id ?? ""] ?? score[sides[1 - i]?.id ?? ""] ?? 0;
            // Three digits (basketball's) set a size smaller, so they never run into the marks.
            const wide = Math.max(mine, theirs) >= 100;
            // Your pick on a score strip (DESIGN.md): a side you picked to win in any of your games here wears a 2 px white underline
            // under its mark, green once it came true at your moment (both sides when your games picked both).
            const came = atEnd && (score[s.id] ?? 0) > (score[sides[1 - i]?.id ?? ""] ?? 0);
            const team = <TeamMark abbr={s.abbr} color={s.color} alt={s.alt} size="sm" tonight team={`team:${league}:${s.id}`} />;
            const plain = picked.has(s.id) ? (
              <span className="relative inline-grid flex-none">
                {team}
                <i aria-hidden data-sport-yours={came ? "right" : "picked"} className={`absolute inset-x-0 -bottom-1 h-[2px] ${came ? "bg-good" : "bg-foreground"}`} />
              </span>
            ) : (
              team
            );
            const mark = (
              <MarkWithBall id={s.id} field={field}>
                {plain}
              </MarkWithBall>
            );
            const num = (
              <b data-sport-score={s.abbr ?? s.id} className={`type-num text-center leading-none tabular-nums ${wide ? "min-w-10 text-[25px] max-[359px]:min-w-9" : `w-8 text-[30px] ${football ? "max-[379px]:w-7" : "max-[359px]:w-7"}`} ${mine >= theirs && scoresOpen ? "" : "text-muted-foreground"}`}>
                {scoresOpen ? mine : "–"}
              </b>
            );
            return (
              <span key={s.id} className="flex items-center gap-1.5 max-[379px]:gap-1">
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
        {football ? (
          <ScoreClock
            down={old || away || atEnd ? null : downOf(field, sides)}
            old={old}
            where={old ? <CatchingUp signal={lost} /> : where}
            tag={{ "data-sport-clock": clock?.mode ?? "none" }}
            state={
              <>
                {dot}
                {/* On your own clock its button says how far behind you are, and the clock's there to read. */}
                {ownWords ? <span className="sr-only">{stateWord}</span> : quiet ? "\u00a0" : stateWord}
              </>
            }
          />
        ) : (
          // On your own clock its button says how far behind you are, and the dot's before the time.
          <div className={`min-w-0 max-w-[100px] text-right ${ownWords ? "flex flex-row-reverse items-center gap-1.5" : ""}`}>
            {/* A long start ("PUCK DROP 2:00 PM", "FIRST PITCH 7:05 PM") breaks before its time rather than run under the home team's mark (the NHL live test). */}
            <b data-sport-where className="type-caption block text-balance text-[17px] leading-tight max-[359px]:text-row">{old ? <CatchingUp signal={lost} /> : where}</b>
            <small data-sport-clock={clock?.mode ?? "none"} className="flex items-center justify-end gap-1.5 whitespace-nowrap text-detail text-muted-foreground">
              {dot}
              {ownWords ? <span className="sr-only">{stateWord}</span> : quiet ? "\u00a0" : stateWord}
            </small>
          </div>
        )}
        <button type="button" data-sport-sync aria-label={`${ownWords ? `${aloud(stateWord)}. ` : ""}Where you are in the game`} onClick={() => setSync(true)} disabled={!started} className="grid size-11 place-items-center rounded-full outline-1 -outline-offset-1 outline-border disabled:opacity-40">
          {ownWords ? (
            <span aria-hidden className="sc-own">
              {ownWords.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </span>
          ) : (
            <Clock3 className="size-5" aria-hidden />
          )}
        </button>
      </header>

      {/* The bar row: the game so far on your clock, each score a pin in the colour of the side that scored; while you watch, its doors
          at the end, Plays and Stats, each opening the top for one look. Over, the recap is the one way in, both its tabs (lane 6 part 65: they
          were offered twice). */}
      <div className={overviewOn ? "mx-4 mt-1 flex h-8 flex-none items-center gap-3" : "contents"}>
        <div className={`relative h-4 ${overviewOn ? "min-w-0 flex-1" : "mx-4 mt-3"}`} aria-hidden data-sport-bar>
          <span className="absolute inset-x-0 top-[7px] h-[3px] rounded-sm bg-card" />
          <span className="absolute left-0 top-[7px] h-[3px] rounded-sm bg-edge" style={{ width: `${bar * 100}%` }} />
          {Array.from({ length: parts - 1 }, (_, i) => (
            <span key={i} className="absolute top-[5px] h-[7px] w-px bg-white/25" style={{ left: `${((i + 1) / parts) * 100}%` }} />
          ))}
          {/* A pin a score, where scores are few (not basketball's, a basket a minute); the newest once the field has it in. */}
          {sportId !== "basketball" && !away && scores.filter((x) => !(field?.hold && x.play.id === last?.id)).map(({ play, by }) => (
            <span
              key={play.id}
              data-pin={side(by)?.abbr ?? ""}
              className="absolute top-[3.5px] -ml-[5px] size-2.5 rounded-full shadow-[0_0_0_1.5px_rgba(255,255,255,.75)]"
              style={{ left: `${progressOf(sportId, parts, game.plays, play) * 100}%`, background: side(by)?.color ? `#${side(by)!.color}` : "var(--foreground)" }}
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
        {unsure ? (
          // Said once it's taken a moment: most answers are in before it would be read.
          <p data-sport-unsure role="status" className="mx-4 mt-24 animate-[mid-fade_.2s_.7s_both] text-center text-detail text-muted-foreground">
            {game.failures > 0 ? <>The game isn&rsquo;t answering yet. Trying again</> : <>Getting the game&hellip;</>}
          </p>
        ) : !clock ? (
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
            liveWhere={liveSaid}
            waiting={{
              said: whoSaid(room, event),
              subs: [...new Set((reddit.read?.threads ?? []).map((t) => t.sub))],
              games: myGames,
            }}
            door={door}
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
              {/* Where the game stands at your moment: the field, the diamond, the court or the rink (live-strip.tsx); before the
                  first play, the matchup and when it starts or how it stands. */}
              <div data-old={old || undefined} className={`[&>section]:mt-0 ${STEP} ${old ? OLD : ""}`}>
                {/* Over at your moment: how it ended, never the last down still drawn (end-strip.tsx). */}
                <Stage
                  over={atEnd && sides.length === 2}
                  field={
                    <div className="relative">
                      <SpotStrip sides={sides} plays={seenPlays} lines={st.lines} people={game.people} onField={setField} rest={{ sport: sportId, words: restWords, matchup: name }} />
                      {askedLine && seenPlays.length > 0 && <AskedLine {...askedLine} meId={mid.meId} />}
                    </div>
                  }
                  end={sides.length === 2 ? <EndStrip league={league} sides={[sides[0], sides[1]]} plays={seenPlays} score={st.score} regulation={reg} periodWord={game.sport.periods.word} onRecap={() => lookInto("plays")} /> : null}
                />
              </div>
              {yoursEl}
            </div>
            <div data-wa-part="game" className={`pb-4 ${UNDER}`}>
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
          overview={{ stops: sp, top: topRef, over: overRef, panel: shelfRef, text: stopText, onDrag: () => setDeep(null), isOpen: !!shelf.open, onShelf: (x) => (x ? shelf.show() : closeShelf()) }}
          league={league}
          event={event}
          eventAt={game.startsAt ? new Date(game.startsAt).toISOString() : null}
          startsAt={firstPlay}
          name={name}
          couchId={couchId}
          room={roomId}
          onCouch={!!ours}
          just={just}
          alone={alone}
          door={door}
          onLeave={pass ? leave : null}
          ended={out && pass ? { words: out.words, by: pass.by } : ended}
          reddit={reddit}
          place={redditPlace}
          added={redditAdded}
          live={clock.mode === "live"}
          started={started}
          running={clock.mode === "live" || (clock.mode === "synced" && clock.running)}
          moment={m}
          momentAt={(pool, wall) => {
            if (clock.mode !== "live") return momentOf(clock, wall);
            // Live: the newest thing known (the last play, the newest comment), never past now: a replayed game's are older than now.
            const lastAt = last ? playMoment(last) : null;
            const newest = Math.max(lastAt ?? -Infinity, ...pool.map((x) => x.at));
            return Math.min(wall, Number.isFinite(newest) ? newest : wall);
          }}
          asOf={game.asOf}
          paused={sync}
          stamp={(at) => gameTimeAt(league, game.plays, at)}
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
                className="nd-press mx-4 mb-2 flex h-14 flex-none flex-col items-center justify-center rounded-[4px] bg-chyron text-chyron-foreground"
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
              ? { title: "Carry on live", line: liveSaid ? `${liveSaid} now · shows the score` : "Shows the score" }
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
        at={last?.period ?? null}
        moment={clock ? m : null}
        over={over}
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
    </ShirtsContext>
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
 *
 * It fills a step a second, as a clock's hand goes, never by an animation: a ring's stroke is drawn again every frame, and that alone kept the page working a
 * third of the time for as long as a game was on, where everything else in it takes a twentieth (2026-12-24).
 */
function RefreshDot({ dot, ring, askedAt, nextAt }: { dot: string; ring: string; askedAt: number | null; nextAt: number | null }) {
  const wait = askedAt != null && nextAt != null ? Math.max(0, nextAt - askedAt) : null;
  const fill = useRef<SVGCircleElement>(null);
  useEffect(() => {
    if (askedAt == null || !wait) return;
    const step = () => fill.current?.setAttribute("stroke-dashoffset", (100 * (1 - Math.min(1, Math.max(0, (Date.now() - askedAt) / wait)))).toFixed(1));
    step();
    const t = setInterval(step, 1000);
    return () => clearInterval(t);
  }, [askedAt, wait]);
  return (
    <span aria-hidden data-sport-refresh={wait != null ? Math.round(wait / 1000) : undefined} className={`relative grid size-3.5 flex-none place-items-center ${ring}`}>
      {wait != null && (
        <svg key={`ring:${askedAt}`} viewBox="0 0 14 14" className="absolute inset-0 -rotate-90 motion-reduce:hidden">
          <circle cx="7" cy="7" r="6" fill="none" strokeWidth="1.5" className="stroke-current opacity-20" />
          <circle ref={fill} cx="7" cy="7" r="6" fill="none" strokeWidth="1.5" pathLength={100} strokeDasharray="100" strokeDashoffset="100" className="stroke-current" />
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
  /** The period you're in: the one it opens on. (It opened on the newest: somebody in the 1st quarter was asked for a time in the 4th.) */
  at: number | null;
  /** Your moment, which says what's offered past the regular ones (offered.ts), and whether the game's over, whatever it is to you. */
  moment: number | null;
  over: boolean;
  onLive: () => void;
  onStart: (() => void) | null;
  onAt: (at: number) => void;
  onHalf: (inning: number, half: "top" | "bottom") => void;
  onPause: (() => void) | null;
}) {
  const plays = p.game.plays.filter((x) => !x.final);
  const reg = p.game.sport.periods.regulation;
  const [period, setPeriod] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [why, setWhy] = useState<string | null>(null);
  // Skip to live from your own clock asks in place first (348 g): it shows what happened since, and an Undo can't unsee a score; the
  // three buttons sit side by side, so Pause → Skip is an easy slip.
  const [skipAsk, setSkipAsk] = useState(false);
  const behindNow = p.clock?.mode === "synced";
  const shownPeriod = period ?? p.at ?? 1;
  const halves = p.baseball ? halvesOffered(plays, reg, p.moment, p.over) : [];
  // Nine of them, the newest first, round the one you're in. (It was the last nine played: somebody in the 2nd of a game that's over couldn't pick the 3rd, and the first of them said whether the 9th had a bottom.)
  const mine = p.at === null ? -1 : halves.findLastIndex((h) => h.inning <= p.at!);
  const most = mine < 0 && !behindNow && !p.over ? halves.length : Math.min(halves.length, Math.max(9, mine + 5));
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
            {/* (In the one line: nothing under a thumb moves for it.) */}
            <p data-sport-sync-why={why ? true : undefined} role={why ? "alert" : undefined} className="text-detail text-muted-foreground">
              {why ?? "Pick the one coming up on your screen, then tap at its first pitch."}
            </p>
            {halves
              .slice(Math.max(0, most - 9), most)
              .reverse()
              .map((h) => (
                <button key={`${h.inning}${h.half}`} type="button" data-sport-half={`${h.half}-${h.inning}`} onClick={() => (momentAtHalf(plays, h.inning, h.half) == null ? setWhy("That half hasn’t been played yet. Check the inning on your screen.") : p.onHalf(h.inning, h.half))} className="nd-press flex h-12 items-center rounded-[4px] bg-card px-3.5 text-row font-semibold">
                  {halfName(h.inning, h.half)}
                </button>
              ))}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Period">
              {Array.from({ length: periodsOffered(plays, reg, p.moment) }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={shownPeriod === n}
                  data-sport-period={n}
                  disabled={!canPick(plays, n, p.over)}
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
              <TimeBox
                data-sport-clock-input
                value={text}
                most={4}
                onChange={setText}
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
        {side && <TeamMark abbr={side.abbr} color={side.color} alt={side.alt} size="xs" />}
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
function YourGames({ stoodOf, onIt, calls: yourCalls, night, byPoints, focus, league, event, sides, on, held, couchId, moment, at: atMoment, reached, beat, stamp, players, switches }: { /** How a call came out by the plays you've seen (use-midgame.ts). */ stoodOf: (leagueId: string) => string | null; switches: React.ReactNode; onIt: { leagueId: string; seasonId: string; episode: number; pick: string | null; named?: MatchupCouchGame["named"]; counted?: Record<string, number> | null; matchup?: MatchupCouchGame }[]; calls: Answer[]; night: NightRow[]; byPoints: boolean; focus: string | null; league: string; event: string; sides: Side[]; on: boolean; held: boolean; couchId: string | null; moment: number; at: AtMoment; reached: number | null; beat: number; stamp: (at: number) => string | null; players: { game: LiveGame; plays: Play[]; lines: Record<string, Stats>; here: string | null } }) {
  const myGames = useMySportsGames().data;
  const seenOf = useSeenFinals();
  // Home's read keeps one game of yours a matchup; the matchup's own (the chips') has every one: a game-night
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
        <CallCard key={card.key} strip fold={{ folds, id: card.key }} league={league} leagueId={card.call.leagueId} couchId={couchId} sides={sides} text={c.text} by={{ name: c.by, userId: c.byId, mine: !!me && c.byId === me }} when={stamp(c.at) ?? "Pre"} at={at} beat={beat} onState={report} stood={stoodOf(card.call.leagueId)} />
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
          <article data-sport-card={g.leagueId} className="relative rounded-[4px] bg-card p-4">
            {seasonOf(g.leagueId) && (
              <button type="button" data-sport-card-open aria-label={`Open ${g.name}`} onClick={() => nav.push(paths.gameOn(seasonOf(g.leagueId)!, g.leagueId, event))} className="absolute inset-0 rounded-[4px] focus-visible:outline-2 focus-visible:outline-foreground" />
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
      {yourCalls.length > 0 ? <CallsHere answers={yourCalls} folds={folds} league={league} rows={night} byPoints={byPoints} switches={switches} /> : switches && <div className="rounded-[4px] bg-card px-4">{switches}</div>}
      {loading && <div aria-busy className="h-14 animate-pulse rounded-[4px] bg-card" />}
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
  const l = m.match?.last;
  const done = !held && !mv.right && l && l.episode === episode && l.points != null && l.theirs != null ? { you: l.points, them: l.theirs, round: l.round } : null;
  const themId = done ? mv.last!.opponent : (mv.next?.opponent ?? null);
  const them = themId ? (g.table.find((r) => r.playerId === themId) ?? null) : null;
  const roundNow = done ? done.round : m.match?.round;
  const round = roundNow === "Final" ? "The championship" : (roundNow ?? (done ? `Week ${episode}` : mv.next ? `Week ${mv.next.episode}` : null));
  const live = done ?? m.live;
  const po = mv.playoffs;
  const titled = po?.seeds && m.match?.out ? po.seeds.map((id) => g.table.find((r) => r.playerId === id)?.name.split(" ")[0]).filter(Boolean) : [];
  const recordOf = (r: (typeof g.table)[number]) => (r.record ? recordSaid({ won: r.record.wins, lost: r.record.losses, tied: r.record.ties }) : "");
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
                {pts == null ? <span className="text-detail font-normal text-muted-foreground">{recordOf(r)}</span> : <span className="type-num tabular-nums">{fmt(pts)}</span>}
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
            <span className="tabular-nums">{recordOf(r)}</span>
          </li>
        ))}
      </ol>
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
            {a.mark && "photo" in a.mark && <Shot src={a.mark.photo} who={a.mark.who} name={a.mark.name} aria-hidden alt="" className="size-8 flex-none rounded-full bg-secondary text-detail" />}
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

/** The calls that come up during the game, and their points: the Calls card's own switches (docs/PLAN-watch-along-talk.md: they were behind
 *  the chat's sliders). */
function CallSwitches({ mid, league }: { mid: Midgame; league: string }) {
  return (
    <>
      <OftenPick at={mid.often} league={league} own={!!mid.asking} onPick={setOften} />
      {mid.priced && mid.asks && <FilterSwitch data="points" label="Points on calls" line={mid.counts ? "200 each game, and chips that add up" : "Off for you · you still answer, for the count"} on={mid.counts} onToggle={mid.togglePoints} />}
    </>
  );
}

/** Your calls on this game (the Calls row's door: lane 6 part 29, live-line's expander): each one, what it answers and how it stands at
 *  your moment, a total's progress toward its line drawn as a bar (yours white, green once it's come true; an Under's the room it has
 *  left, emptying as the total climbs: lane 6 part 30); ticked once right, faded
 *  once not. Folded, how many came true, else how many there are. The chips' answers, so the two never disagree. */
function CallsHere({ answers, folds, league, rows = [], byPoints = false, switches = null }: { /** Whether calls come up here, and for points. */ switches?: React.ReactNode; answers: Answer[]; folds: ReturnType<typeof useFolds>; league: string; /** The night's count so far, everyone's: by points, the table. */ rows?: NightRow[]; byPoints?: boolean }) {
  const decided = answers.filter((a) => a.state);
  const right = decided.filter((a) => a.state === "right").length;
  // A half tied counts neither way and has nothing left to settle.
  const open = answers.filter((a) => !a.state && !a.off).length;
  const fact = decided.length ? `${right} of ${decided.length} right${open ? ` · ${open} to settle` : ""}` : `${answers.length} on this game`;
  const { letters, color } = gameMark(YOUR_CALLS, "Your calls");
  return (
    <FoldCard id={YOUR_CALLS} folds={folds} line={{ mark: <FoldMark color={color}>{letters}</FoldMark>, name: "Your calls", fact }} attrs={{ "data-sport-yours-calls": "" }}>
      {(f) => (
        <article data-sport-calls-card className="relative rounded-[4px] bg-card p-4">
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
          {switches && <div className="-mb-3 mt-2 border-t border-border">{switches}</div>}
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
            <TeamMark abbr={a.mark.team.abbr} color={a.mark.team.color} alt={a.mark.team.alt} size="xs" team={`team:${league}:${a.mark.team.id}`} className="!size-8" />
          ) : a.mark ? (
            <Shot src={a.mark.photo} who={a.mark.who} name={a.mark.name} aria-hidden alt="" className="size-8 flex-none rounded-full bg-secondary text-detail" />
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
            <span className="truncate text-detail tabular-nums text-muted-foreground">{[a.about, a.second, a.late].filter(Boolean).join(" · ")}</span>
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

/** Where in the game you were when you said something (your own clock's moment), kept for the visit: yours show at it. */
const saidAtMoment = new Map<string, number>();

/** A GIF in the talk, as a show's has one (show/watch-along.tsx). */
const SaidGif = ({ g }: { g: Pick<GifHit, "url" | "w" | "h" | "title"> }) => (
  // eslint-disable-next-line @next/next/no-img-element -- a GIF from its own hosts
  <img data-said-gif src={g.url} alt={g.title || "GIF"} className="mt-0.5 block max-h-[120px] w-[150px] max-w-full rounded-[4px] object-cover" style={{ aspectRatio: `${g.w} / ${g.h}` }} />
);

/** Clocks this close are together. */
const SAME_MS = 15_000;
/** How far back a game's Reddit starts as you open it: its last few minutes, so the talk isn't empty until the next. */
const REDDIT_BACK = 3 * 60_000;
const NO_COMMENTS: RedditComment[] = [];
const itself = (at: number) => at;

/** Who's talked about this game, for Watch from: whoever waits for you, else whoever you may read already. */
function whoSaid(room: RoomChat | undefined, event: string): { who: string; faces: { id: string; name: string }[] } | null {
  const held = room?.held.find((h) => h.event === event);
  if (held) return { who: heldNames(held), faces: held.ids.map((id, i) => ({ id, name: held.who[i] })) };
  const people = new Map((room?.messages ?? []).filter((x) => x.event === event && x.userId && x.userId !== room?.you.userId).map((x) => [x.userId!, x.name]));
  if (!people.size) return null;
  const by = { who: [...people.values()].slice(0, 2), others: people.size > 2, couch: false };
  return { who: heldNames(by), faces: [...people].slice(0, 2).map(([id, name]) => ({ id, name })) };
}

/** Live, a phone that's had the plays this lately knows how the game stands. */
const TOLD_MS = 20_000;

/**
 * The talk under the game (the user, 2026-11-29: "instead of React it's Chat"; docs/PLAN-watch-along-talk.md: ui/talk.tsx): what friends
 * say, and both teams' Reddit threads folded between them, in the game's own time, all held to your moment. Yours sit on the right,
 * stamped where you were. Under it the box, and the door to making a game.
 */
function LiveChat(p: {
  league: string;
  event: string;
  eventAt: string | null;
  /** Its first play's moment, else its start (ms). */
  startsAt: number | null;
  name: string;
  couchId: string | null;
  /** Whose talk this is: your couch's, or somebody else's you came to by its letters (pass.ts). */
  room: string | null;
  /** You're on a couch, whether or not its switch is on. */
  onCouch: boolean;
  /** Just you on it: what you say is this phone's (`alone`). With the couch on again it's still there, as yours. */
  just: boolean;
  alone: RoomChat;
  /** The couch's switch, under who's here. */
  door: CouchDoor | null;
  /** Here by the letters: out for good, by your own hand; and, once you're not in it any more, why. */
  onLeave: (() => void) | null;
  ended: { words: string; by: Pass["by"] } | null;
  reddit: ReturnType<typeof useRedditThread>;
  /** Where its threads are for, and the ones people added by hand. */
  place: RedditPlace;
  added: ReturnType<typeof useRedditAdded>;
  live: boolean;
  /** It's begun. */
  started: boolean;
  /** Your clock's running (live, always). */
  running: boolean;
  /** Your moment now (Infinity live). */
  moment: number;
  momentAt: (pool: RedditComment[], wall: number) => number;
  /** When this phone last had the plays (ms). */
  asOf: number | null;
  /** Setting where you are: nothing new comes, and the chat's out of sight (it could be ahead of your screen). */
  paused: boolean;
  stamp: (at: number) => string | null;
  /** The game's over at your moment (the empty chat says so). */
  over: boolean;
  above?: React.ReactNode;
  /** The calls that come up during the game: the one that's up, hung over the top of the chat (midgame/midgame.tsx), the night's count
   *  once it's over (the chip has yours till then), and a tap on it (your calls). */
  mid: Midgame;
  tally: NightRow[];
  /** By points, else by right calls. */
  byPoints: boolean;
  onCalls: () => void;
  /** The game's sides, for a call's card (step 5). */
  sides: Side[];
  /** Its players' surnames, covered in Reddit's comments when you've chosen to hide names (useNameCover). */
  names: string[];
  /** The overview's split (wa-overview-shape.md): its stops, the top, its pinned overview and the shelf's open panel (so the seam never
   *  cuts a row), the seam's words for where it is, a drag (which ends a door's look), and the shelf opened or closed by it. */
  overview: { stops: ReturnType<typeof useStops>; top: React.RefObject<HTMLDivElement | null>; over: React.RefObject<HTMLDivElement | null>; panel: React.RefObject<HTMLDivElement | null>; text: string; onDrag: () => void; isOpen: boolean; onShelf: (open: boolean) => void };
}) {
  const roomRead = useLeagueRoom(p.league, p.room);
  const room = p.just ? p.alone : p.ended ? undefined : roomRead.data;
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
  const you = useMe();
  // What's arrived since the chat opened rises in; what was there when it opened doesn't.
  const [openedAt] = useState(() => Date.now());
  // The four letters anybody else can come in by, and whoever has (letters.tsx).
  const letters = useGameLetters({ league: p.league, event: p.event, couchId: p.couchId, onCouch: p.onCouch, me: you.id, night: p.just ? undefined : roomRead.data?.night, game: { name: p.name, at: p.eventAt, sides: p.sides }, over: p.over, place: hereT || openedAt, openedAt });
  // Who else has the game open, on the room's own poll (sports/here.ts): each by how far their clock is from yours, never by what's happened.
  useOnGame(p.league, p.room, p.event, () => ({ clock: p.live || !Number.isFinite(p.moment) ? null : p.moment, running: p.running, told: p.live && p.asOf != null && Date.now() - p.asOf < TOLD_MS }));
  // As of the poll's last answer, every 5 s.
  const wall = roomRead.dataUpdatedAt;
  // (The clock isn't said on it: the score here may be held.)
  const elsewhere = useElsewhere(
    !p.over && lobbyTime(p.eventAt, nowT) && p.sides.length === 2 ? { id: p.event, league: p.league, at: Date.parse(p.eventAt!), moment: "on", clock: null, away: sideOf(p.sides.find((s) => !s.home) ?? p.sides[0]), home: sideOf(p.sides.find((s) => s.home) ?? p.sides[1]) } : null,
    (room?.here ?? []).filter((h) => !h.guest && h.agoMs < PRESENT_MS).map((h) => ({ userId: h.userId, name: h.name }))
  );
  function sideOf(s: Side) {
    return { id: s.id, name: s.short, abbr: (s.abbr ?? s.short).slice(0, 4), color: s.color, alt: s.alt, key: teamKeyOf(p.league, s.id) };
  }
  const inHere = (room?.here ?? []).map((h): InIt => ({ ...placeOf(h), guest: h.guest && letters.row(h.userId) }));
  function placeOf(h: NonNullable<RoomChat["here"]>[number]): InIt {
    if (h.agoMs >= PRESENT_MS) return { id: h.userId, name: h.name, ...(h.live || h.running ? { state: "lost", where: lastHeard(h.agoMs) } : { state: "paused", where: "paused" }) };
    if (!h.live && !h.running) return { id: h.userId, name: h.name, state: "paused", where: "paused" };
    const theirs = h.live ? wall : (h.at ?? 0) + h.agoMs;
    const apart = theirs - (p.live || !Number.isFinite(p.moment) ? wall : p.moment);
    // Two phones on the one airing are read a few seconds apart.
    return Math.abs(apart) < SAME_MS ? { id: h.userId, name: h.name, state: "with", where: "with you" } : { id: h.userId, name: h.name, state: "apart", where: offsetText(apart) };
  }
  const act = useRoomActions(p.league, p.room);
  // Yours, taken back: gone from here at once, and from everybody's when that's in; a no puts it back.
  const [takenBack, setTakenBack] = useState<ReadonlySet<string>>(new Set());
  const takeBack = (id: string) => {
    setTakenBack((x) => new Set([...x, id]));
    act.unsay(id).catch((e: Error) => {
      if (takenOut(e)) return;
      setTakenBack((x) => new Set([...x].filter((y) => y !== id)));
      toast.quiet(e.message || "That didn't go through");
    });
  };
  const text = useRedditText();
  const cover = useNameCover(p.names);
  const [silenced] = useSilenced();
  const [amount] = useAmount();
  const off = amount === "off";
  const follows = useYourTeams().data;
  // Half a line typed is still there when the phone closes the app and it's opened again (in-hand.ts).
  const [draft, setDraft] = useInHand("draft", "", (x) => typeof x === "string");
  const [typing, setTyping] = useState(false);
  // Take a sip on it (src/new/sip): the couch's comes with its talk; by yourself, it's asked for once.
  const sipPlace = useMemo<SipPlace>(() => ({ league: p.league, event: p.event, couchId: p.couchId }), [p.league, p.event, p.couchId]);
  const sips = !p.onLeave && !p.ended && (p.just || !!p.couchId || !p.room);
  const sipSaid = roomRead.data?.sip;
  useEffect(() => {
    if (sipPlace.couchId) heardSip(sipPlace, sipSaid === "same" ? undefined : sipSaid);
    else void sipApi.read(sipPlace, null).catch(() => {});
  }, [sipPlace, sipSaid]);
  const sipAt = p.live || !Number.isFinite(p.moment) ? ("live" as const) : p.moment;
  const momentNow = useRef(sipAt);
  useEffect(() => {
    momentNow.current = sipAt;
  });
  const members = useCurrentCouch(useHome().data)?.members;
  const openDeal = () =>
    openSip({
      place: sipPlace,
      name: p.name,
      when: gameDay(p.eventAt),
      on: { league: p.league },
      couch: (members ?? []).map((m) => ({ id: m.userId, name: m.name })),
      at: () => (momentNow.current === "live" ? Date.now() : momentNow.current),
      onWatch: () => {},
    });
  const { all: unsent, waiting } = useOutbox();
  const thread = p.reddit.read;
  const came = useRedditPacer({ pool: !thread || off || p.paused ? NO_COMMENTS : thread.comments, live: p.live, moment: p.momentAt, delay: redditDelay(p.live), catchUp: REDDIT_BACK });
  // One that came while you were live is out of sight once you've set your place earlier in the game, a minute short of there.
  // (What was said before it started waits for nothing once it has.)
  const end = p.live ? Infinity : Math.max(p.moment - redditDelay(false) + 1000, p.startsAt != null && p.moment >= p.startsAt ? p.startsAt : -Infinity);
  const reached = useRedditTalk({ came, before: off ? null : p.reddit.opened, placeOf: itself, end, off: silenced, threads: [...(thread?.threads ?? []), ...(p.reddit.opened?.before ?? [])].map((t) => t.id) });
  useKeepTalk(p.place, p.added.ids, thread, p.reddit.opened?.before, reached.said, !off && !p.paused && p.reddit.answered);
  // None yet since it began: how long till the first, by your clock (never by the game's, which would say how far on it gets).
  const begins = p.eventAt ? Date.parse(p.eventAt) : 0;
  const first = p.live ? null : firstOf({ next: p.reddit.opened?.next ?? [], pool: thread?.comments ?? NO_COMMENTS, begins, off: silenced });
  const due = first == null ? null : first + redditDelay(false) - p.moment;
  const wait = !p.reddit.answered || p.reddit.coming || p.reddit.filling || p.reddit.failed || !thread?.threads.length || reached.said.some((c) => c.at >= begins) ? undefined : due != null && due > 0 ? inMinutes(due) : reached.said.length ? undefined : null;

  const me = room?.you.userId ?? null;
  const lines: TalkLine[] = [...letters.lines];
  for (const m of room?.messages ?? []) {
    if (m.event !== p.event || takenBack.has(m.id)) continue;
    const mine = !!me && m.userId === me;
    // Where it was said in the game: its author's moment when they were behind live (kept with it), else when it was sent.
    const at = saidAtMoment.get(m.id) ?? m.moment ?? Date.parse(m.at);
    // Said further on in the game than you are: it waits for your moment. Yours too, as on a show (a moment's grace, for one just sent): what
    // you said live, before going back, sat after everything here and Reddit was folded away behind it.
    if (!p.live && at > p.moment + (mine ? 2000 : 0)) continue;
    const line = { key: `c:${m.id}`, place: at, when: p.stamp(at) ?? "Pre", fresh: Date.parse(m.at) > openedAt && !outbox.justBack() };
    lines.push(
      m.call
        ? {
            ...line,
            // A call (step 5): its line, at the game's time it was made.
            node: (
              <li data-chat-call>
                <CallCard league={p.league} leagueId={m.call} couchId={p.couchId} sides={p.sides} text={m.text} by={{ name: m.name, userId: m.userId, mine }} when={line.when} at={p.live || !Number.isFinite(p.moment) ? null : Math.round(p.moment)} stood={p.mid.stoodOf(m.call)} line={{ onShow: showCall, inStrip: stripCalls.has(m.call) }} />
              </li>
            ),
          }
        : { ...line, person: { id: m.userId ?? m.id, name: m.name, mine, body: m.gif ? <SaidGif g={m.gif} /> : m.text, onTakeBack: mine ? () => (p.just ? unsayAlone(p.event, m.id) : takeBack(m.id)) : undefined } }
    );
  }
  // What you said by yourself, once the couch is on again: yours still, and it says nobody else has it.
  for (const m of p.just ? [] : p.alone.messages) {
    const at = m.moment ?? Date.parse(m.at);
    if (!p.live && at > p.moment + 2000) continue;
    lines.push({ key: `a:${m.id}`, place: at, when: `${p.stamp(at) ?? "Pre"} · only you`, fresh: false, person: { id: you.id, name: you.name, mine: true, body: m.text, onTakeBack: () => unsayAlone(p.event, m.id) } });
  }
  // Yours still on their way: there as you send them, and "Waiting to send" with no signal.
  for (const e of roomUnsent(unsent, p.league, p.room, p.event)) {
    const said = e.body as { text?: string; gif?: GifHit; moment?: number };
    const at = said.moment ?? e.tapped;
    if (lines.some((l) => l.person?.mine && (said.gif ? typeof l.person.body !== "string" : l.person.body === said.text) && l.place >= at - 2000)) continue;
    lines.push({ key: `say:${e.key}`, place: at, when: waiting.some((w) => w.key === e.key) ? "Waiting to send" : (p.stamp(at) ?? "Pre"), fresh: true, person: { id: you.id, name: you.name, mine: true, body: said.gif ? <SaidGif g={said.gif} /> : said.text, onTakeBack: () => void outbox.takeOut(e.key) } });
  }
  // Where it starts, under what people said before it (1200).
  const startsAt = p.startsAt;
  if (startsAt != null && p.started && (p.live || p.moment >= startsAt) && reached.said.length && reached.said[0].place < startsAt) lines.push({ key: "begins", place: startsAt, when: "", fresh: false, node: <Begins>{StartWord(p.league)}</Begins> });
  lines.sort((a, b) => a.place - b.place);
  // Whose thread a comment's from: its team's colour, and your own team's a little ahead.
  const tints = Object.fromEntries(p.sides.flatMap((x) => ((s) => (s ? [[s.toLowerCase(), x.color]] : []))(subredditOf(p.league, x.abbr))));
  const yourTeam = follows?.teams.find((x) => p.sides.some((s) => s.id === x.id));

  const talkPane = useRef<HTMLDivElement>(null);
  const talkList = useRef<HTMLOListElement>(null);
  // The top sized from its stop: the overview's own height, or open's share.
  const sp = p.overview.stops;
  const settle = useShelfLayout({ top: p.overview.top, pane: talkPane, over: p.overview.over, panel: p.overview.panel, stop: sp.stop, nonce: sp.nonce, pad: 6, on: true });

  // Not in it any more: that, and why, is the last thing there.
  if (p.ended) lines.push({ key: "ended", place: Infinity, when: "", fresh: true, node: <EndedPlate {...p.ended} /> });

  /** There's somebody to say it to, or it's yours to keep. */
  const says = p.just || (!!p.room && !p.ended);
  const sayBox = useRef<HTMLInputElement>(null);
  const [gifs, setGifs] = useState(false);
  const say = (t: string, gif?: GifHit) => {
    if (!says) return;
    const moment = !p.live && Number.isFinite(p.moment) ? Math.round(p.moment) : null;
    if (p.just) return sayAlone(p.event, t, moment);
    act.say(t, { event: p.event, eventAt: p.eventAt, eventName: p.name, moment }, gif).then(
      (line) => void (line && moment != null && saidAtMoment.set(line.id, moment)),
      (e: Error) => {
        if (takenOut(e)) return;
        // Back in the box to send again, and said (it failed without a word: round 19).
        if (!gif) setDraft((d) => d || t);
        toast.quiet(e.message || "Didn't send. Try again.");
      }
    );
  };
  const send = () => {
    const t = draft.trim();
    if (!t || !says) return;
    setDraft("");
    say(t);
  };

  return (
    <>
      {elsewhere?.sheet}
      <GifSheet open={gifs} subtitle={p.name} onOpenChange={setGifs} onPick={(g) => (setGifs(false), say("GIF", g))} />
      <Seam
        split={typeof sp.stop === "number" ? sp.stop : 0.3}
        onKeep={(v, px) => {
          p.overview.onDrag();
          const to = settle(v, px);
          sp.keep(typeof to === "number" ? to : "reference");
          if (typeof to !== "number") p.overview.onShelf(to === "open");
        }}
        chat={{ pane: talkPane, list: talkList }}
        stops={{
          text: p.overview.text,
          reset: () => (sp.keep("reference"), p.overview.onShelf(true)),
          step: (dir) => (typeof sp.stop === "number" ? dir < 0 && sp.keep("reference") : dir < 0 ? p.overview.onShelf(false) : p.overview.isOpen ? sp.keep(0.6) : p.overview.onShelf(true)),
          home: () => p.overview.onShelf(false),
          end: () => sp.keep(0.8),
        }}
      />
      <Talk
        pane={talkPane}
        list={talkList}
        text={text}
        cover={cover}
        here={hereT}
        lines={lines}
        hidden={p.paused}
        attrs={{ "data-sport-chat": true }}
        reddit={{
          said: reached.said,
          count: reached.count,
          end,
          threads: panelThreads(thread?.threads ?? [], p.added.added, { behind: !p.live, takeOut: p.added.takeOut }),
          ready: p.reddit.answered && !p.reddit.coming,
          failed: p.reddit.failed,
          coming: p.reddit.coming,
          earlier: p.reddit.filling,
          wait,
          momentOf: itself,
          placeOf: itself,
          read: (win) => readReddit(p.place, p.added.ids, win),
          tints,
          mine: yourTeam ? subredditOf(p.league, yourTeam.abbreviation) : null,
        }}
        onPanel={p.mid.setPanel}
        left={<Here on="game" missed={p.mid.missed} here={[...inHere, ...letters.away(inHere.map((h) => h.id))]} door={p.door} known={p.just || !p.room || !!room || !!p.ended} letters={letters.on} onLeave={p.onLeave} elsewhere={p.onLeave || p.ended ? null : elsewhere} />}
        // (A guest puts nothing in front of the couch, and there's nothing left to add to once they're out.)
        finder={
          p.onLeave || p.ended
            ? null
            : {
                subs: thread?.subs ?? [],
                at: p.eventAt ? Date.parse(p.eventAt) : null,
                couch: !!p.couchId,
                behind: !p.live,
                look: (ask) => p.added.look(ask, p.live ? null : p.moment),
                add: (t) => p.added.add(t.url),
              }
        }
        over={p.mid.here ? <MidPlate mid={p.mid} sides={p.sides} league={p.league} onCalls={p.onCalls} /> : null}
        empty={
          <li data-sport-chat-empty className="pb-1 text-detail leading-snug text-muted-foreground">
            {p.just
              ? "What you say here stays yours."
              : p.onLeave
                ? "You’re in. What’s said from now on shows here."
                : p.over
                  ? p.couchId
                    ? "Nobody chatted during this one. You still can."
                    : "Nothing was said here during this one."
                  : p.couchId
                    ? "What your friends say shows here as the game reaches you."
                    : "What’s said about the game shows here as it reaches you."}
          </li>
        }
      />

      {p.above}
      {p.byPoints ? <CallTally label="Tonight:" rows={topOf(p.tally).map((r) => ({ ...r, points: r.bank ?? 0 }))} /> : <CallTally rows={p.tally.map((r) => ({ ...r, points: r.right }))} />}

      {sips && <SipFoot place={sipPlace} at={sipAt} hidden={typing || p.paused || p.over} onUp={() => p.overview.onShelf(false)} />}
      {sips && <SipEnd place={sipPlace} over={p.over} name={p.name} on={{ league: p.league }} game />}
      {/* What you say (its emoji and GIFs in the box's end, till there's something to send), the door to making a game. Nothing once you aren't in it. */}
      <form
        hidden={!!p.ended}
        data-toast-floor
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className={`relative z-20 flex-none items-center gap-2 border-t border-border bg-background px-4 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2 [[data-sip-foot]+&]:border-t-0 ${p.ended ? "hidden" : "flex"}`}
      >
        {/* Send is in the box, as it is on a show and in a room, so the game button stays where it is as you type. */}
        <span className="flex h-11 min-w-0 flex-1 items-center gap-1 rounded-full bg-card pl-4 pr-1.5 has-[input:focus]:outline-1 has-[input:focus]:outline-foreground">
        <input
          ref={sayBox}
          data-sport-chat-input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          disabled={!says}
          placeholder={p.just || p.onLeave ? "Say something…" : !p.couchId ? "Chat's for a couch's games" : "Tell your friends…"}
          maxLength={p.onLeave ? 140 : 500}
          aria-label="Chat"
          className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground disabled:opacity-60"
        />
        {draft.trim() ? (
          <button type="submit" data-sport-chat-send aria-label="Send" disabled={!says} className="nd-press relative grid size-8 flex-none place-items-center rounded-full bg-plate text-plate-foreground before:absolute before:-inset-1.5 before:content-[''] disabled:bg-transparent disabled:text-muted-foreground">
            <Send className="size-4" aria-hidden />
          </button>
        ) : (
          <EmojiButton input={sayBox} disabled={!says} onSay={(x) => say(x)} onGif={!p.just && !p.onLeave && room?.gifs ? () => setGifs(true) : undefined} onOpen={p.mid.setPanel} />
        )}
        </span>
        {/* One of your own, for everybody here at the next break that's anybody's. */}
        <CouchAsk mid={p.mid} league={p.league} />
        {/* Make a game at your moment (docs/PLAN-make-a-game.md step 4: the live view's door; its calls come with step 5). It's the couch's, who hear of
            it: by yourself there's only a sip to take, and on somebody else's there's none. */}
        <button type="button" hidden={!!p.onLeave} data-live-calls data-make-door={p.event} aria-label="Make a game on this" onClick={() => (p.just || !p.couchId ? openDeal() : openMakeGame({ league: p.league, event: p.event, sip: openDeal }))} className="nd-press grid size-11 flex-none place-items-center rounded-full bg-card text-foreground">
          <Gamepad2 className="size-[22px]" aria-hidden />
        </button>
      </form>
    </>
  );
}
