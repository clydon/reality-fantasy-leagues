"use client";

import { kindOf } from "@/lib/game/spans";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChartColumn, ChevronRight, Gamepad2, GlassWater, List, LogOut, MessageCircleQuestion, Send, Users } from "lucide-react";
import { AWAY_MS, GONE_MS } from "@/lib/game/watch-saved";
import { span, type Copy } from "@/lib/game/tv-clock";
import { behind, clockAtMoment, leftSince, live, momentOf, nudge, pause, playAt, playMoment, resume, runsOn, type GameClock, type LeftSince } from "@/lib/sports/clock";
import { atOf, backTo, kindOf as gameKind, likelyAt, nextWords as nextOn, onTo, putClockAt, stopped as isStop, WIDEST, withNone } from "@/lib/sports/tv-game";
import { fullLines } from "@/lib/sports/full-lines";
import { BEHIND_EVERY_MS, EVERY_MS, LiveGame } from "@/lib/sports/live";
import { keepBehind, readAnswer, usualBehind, writeAnswer } from "../watch/kept";
import { GamesSheet, NightRow as YourNightRow, type More } from "../watch/night";
import { Away, Ended, Gone, Head, Late, RING, Stopped } from "../watch/parts";
import { GameTv, type Board } from "../watch/sheets";
import { useTouched } from "../watch/touch";
import { WithLine, WithYou, type Beside } from "../watch/with-you";
import type { YourNight } from "@/lib/game/night-stand";
import { toldPlays, type ToldPlay } from "@/lib/sports/talk-plays";
import { ComeInSheet, WhoCan } from "../ui/come-in";
import { Sheet } from "../ui/sheet";
import { useSignalLine } from "../ui/signal";
import { CallsHere, CallSwitches, nightOf as yourNightOf, OneGame, ordinalOf, rootIn, SportLine } from "./night";
import { TalkPlay } from "./talk-play";
import { CatchingUp, OLD, STEP } from "./catching-up";
import { Down, Marks, Outs, Plate, Score } from "./game-where";
import { boardAt, boardPut, cornerOf, NOT_YET, periodWords } from "./tv-corner";
import { liveNflClock, nflSeconds } from "@/lib/sports/nfl-clock";
import { estimateNbaClock, nbaSeconds } from "@/lib/sports/nba-clock";
import { type GameState, type Play, type Stats } from "@/lib/sports/sport";
import { useOnGame, useYourTeams, readReddit, useCouchGames, useGamesQuestions, redditWindow, useCouchSwitch, useCurrentCouch, useHome, useLeagueRoom, roomUnsent, useMySportsGames, useKeepTalk, useRedditThread, useRedditAdded, useRoomActions, useSetRecording, useSportsRecordings, useLeftWatching, outOf } from "../data";
import { byPass, dropPass, usePass, type Pass } from "../pass";
import type { RedditComment } from "@/lib/server/reddit";
import type { GifHit, OpenAt, RedditPlace, RoomChat } from "../data";
import { Layer } from "../ui/live-layer";
import { panelThreads, useAmount, useSilenced } from "../ui/reddit-panel";
import { useRedditPacer, useRedditTalk } from "../ui/reddit-pacer";
import { Begins, Talk, type TalkLine } from "../ui/talk";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { lobbyTime, useElsewhere } from "./lobbies";
import { couchDoor, type CouchDoor } from "../ui/couch-door";
import { sayAlone, unsayAlone, useAloneRoom } from "./alone";
import { EndedPlate, useGameLetters, useRoomLook } from "./letters";
import { leavePass } from "./pass-return";
import { noteWaiting, stopWaiting, waitedTill } from "./in-before";
import { PRESENT_MS } from "@/lib/game/watch-along";
import { heldNames } from "@/lib/game/said";
import { LookProvider } from "../show/people-look";
import { subredditOf } from "@/lib/sports/subreddits";
import { useWakeLock } from "../ui/keep-awake";
import { toast } from "../ui/toast";
import { useLiveGame, useSides, clockKey, readClock, writeClock } from "./live-game";
import { useRedditText, useNameCover, surnames } from "../ui/reddit-words";
import { TeamMark } from "./parts";
import { SpotStrip, type FieldState, type Side } from "./live-strip";
import { downOf } from "./score-clock";
import { elapsedClock, gameTimeAt, mmss, scoringOf, tvSeconds, whenOf } from "./play-words";
import { FootballLog } from "./play-log";
import { comeIn, leaveGame, readLeft, useLeftPlaces, writeLeft, type Left } from "./place";
import { forgetWith } from "@/lib/sports/lobbies";
import { useWentBack } from "../ui/page";
import { EmojiButton } from "../ui/emoji-button";
import { GifSheet } from "../ui/gif-sheet";
import { Recap, WatchFrom } from "./watch-from";
import { startMoment } from "@/lib/sports/moment-read";
import { redditDelay } from "@/lib/sports/reddit-delay";
import { cameIn, firstOf, inMinutes, type Stood } from "@/lib/talk";
import { CallCard, CallTally, useGameCalls } from "./call-card";
import { tableOf, topOf, type NightRow } from "@/lib/sports/call-points";
import { lineOn } from "@/lib/sports/quick-football";
import { PlayersCard, playersAt, playersSaid } from "./live-players";
import { MidPlate, nextWords, Riding } from "./midgame/midgame";
import { LineAt } from "./midgame/field-line";
import { midAnswers, nightOf, pointOf, useMidgame, type Midgame } from "./midgame/use-midgame";
import { openMakeGame } from "./make-open";
import { SipFoot } from "../sip/foot";
import { SipEnd } from "../sip/end";
import { openSip } from "../sip/host";
import { heardSip, sipApi, type SipPlace } from "../sip/table";
import { gameDay } from "../sip/when";
import { periodOf } from "@/lib/sports/period";
import { noteSeen, showScore, useHeldKnown, useHideSportsKnown, useScoreWaits, useShownScores } from "./scores";
import { WatchStats } from "./watch-stats";
import { EndStrip, Stage } from "./end-strip";
import { useMe } from "../session";
import { useUncover, useWatching } from "../last-page";
import { useHand, useInHand } from "../in-hand";
import { ON_FOR } from "@/lib/game/your-row";
import { outbox, takenOut, useOutbox } from "../outbox";
import { useMatchupModel } from "./matchup/model";
import { atYourMoment, bankSaid, momentRace, momentShare, reachedAt, callAnswers, pickedSides, useSeenFinals, useHeldInWeek, weekHeld, weekEnded, useYourMatchupGames, yourNights, type Answer, type AtMoment } from "./watch-yours";
import { StartWord } from "@/lib/sports/make-game";
import { headerWords, hereOnClock } from "@/lib/sports/watch-header";

// A sport's live view (docs/PLAN-live-view.md slice 1; the design: Round 2m, .impeccable/mocks/casual-r2g/sports.part.js, decisions.md
// 2026-11-28 "Sports during a live game"): the same live view as a show's, with the game as its clock. Across the top the score and
// where the game is; under it the game so far, each score a pin, and the sport's strip (live-strip.tsx: the field, the diamond,
// the court, the rink). Then the split (the user, 2026-11-29; .impeccable/mocks/live-split/index.html): on top, 60%, your games
// on this game as cards you swipe (each one's table, scored live by the server: sports/live-lines.ts) and every play, newest
// first; below, 40%, one chat, the couch's messages on their plates with Reddit's game threads between them, all held to your
// moment, and the chat's input with its filter and the game's live calls (disabled until A15). Results arrive by themselves.
// Watching later and syncing (slice 2): a game hidden from you runs on your own clock, chosen first (from the start, catch me up
// then live, or set where you are); syncing matches your screen, never the score. Coming to it late or after (BACKLOG 306,
// watch-from.tsx): with no clock of yours on the game yet, it opens held on Watch from (the game clock up front, set to the start).
// Where you are (January 2027; docs/design-round/watch-along-one-spec.md): the top, the line over the talk and the cover are the show's
// own (watch/), and its clock goes by the next thing on television (lib/sports/tv-game.ts); at the end, the recap behind one button.

/** The watch along keeps the screen on for as long as you're watching (the user, 2026-12-21: "on the watch along the screen is
 *  always on"), as a show's does (show/watch-along.tsx): live, on your own clock, paused, or choosing where to start. */
const WATCHING = { maxMs: Infinity };
/** Once the game's over for you, half an hour more (the recap, the post-game thread), then the phone sleeps as usual. */
const AFTER = { maxMs: 30 * 60_000 };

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

/** Nobody's said where they are since they were last here (clock.ts leftSince); `put`: back there, till their television is. */
type Stand = LeftSince["stand"] | { is: "put" };
/** The same, opened again: by the place kept as it was last up. */
function cameBack(event: string, clock: GameClock | null): { clock: GameClock | null; stand: Stand | null } {
  const was = readLeft(event);
  return (clock && was && was.moment != null && was.running && leftSince(clock, was.wall, Date.now())) || { clock, stand: null };
}
/** The wall clock, read when something's tapped (never while drawing). */
const wallClock = () => Date.now();
/** Live, as far behind it as their television runs (kept.ts): a stream's half a minute. */
const onAir = (by = usualBehind("game")): GameClock => (by >= 15_000 ? nudge(live(), Date.now(), -by) : live());
/** Further behind than a stream ever runs, it isn't live any more. */
const LIVE_MOST = 3 * 60_000;
/** Just moved on past something: what it brings waits this long, so a tap by mistake can be taken back before anything's read. */
const HELD_MS = 4_000;
/** A play's said in the talk this long after it reaches you: the field draws it first. */
const DRAWN_MS = 5_000;
interface Move { way: number; was: GameClock; /** Live: how far these taps have come to. */ by: number }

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
  // BACKLOG 566: your pick's white rule on the Stats' team doors (your games' one pick on this game, as a side), and a call waiting on you.
  const yourPick = (useMySportsGames().data?.games ?? []).find((g) => g.league === league && g.event === event)?.pick ?? null;
  const yourSide = yourPick ? (sides.find((s) => [s.id, s.name, s.short, s.abbr].includes(yourPick))?.id ?? null) : null;
  const dueCalls = useGameCalls(couchId, league, event, false, null);
  // View team stats, kept open across Plays and Stats for the visit (Intent section 5).
  const statsFold = useState(false);
  /** What their television says, being put in: where it opens, and whether that's only where we think they are. */
  const [tv, setTv] = useState<{ board: Board; guess: boolean } | null>(null);
  const [moves, setMoves] = useState<Move[]>([]);
  const [jumps, setJumps] = useState(0);
  const [wait, setWait] = useState<number | null>(null);
  /** How they said they watch games, the last time: some ads they sit through, till they've said. */
  const [own, setOwn] = useState<Exclude<Copy, "live">>(() => readAnswer("game").copy ?? "ads");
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
  const [opened] = useState(() => cameBack(event, readClock(key)));
  const [stand, setStand] = useState(opened.stand);
  const away = stand?.is === "away";
  const [kept, setKept] = useState<GameClock | null>(() => opened.clock ?? (openLive && !hidden ? onAir() : null));
  // (Whether its score's held from you is only known once your switches are in, and what you've shown: a new phone, or somebody a friend's letters have just
  // brought here. Then it's live, as asked, and not a word of Watch from first.)
  const heldKnown = useHeldKnown();
  if (openLive && !kept && heldKnown && !hidden) setKept(() => onAir());
  const { lost } = useOutbox();
  // Your games and calls on this matchup (the matchup screen's model).
  const read = useMatchupModel(league, event);
  // A call made on the game is one of the Calls, never a game's chip of its own ("Call · Chiefs' next drive", "Nothing scored yet"), nor
  // its side a pick of who wins.
  const model = useMemo(() => ({ ...read, games: read.games.filter((g) => g.join.call === undefined) }), [read]);
  /** Your games, opened: "" all of them, or the one of them (or the line under them) that's open. Still open when the phone puts the page away and it's come back to. */
  const [gamesOpen, setGamesOpen] = useInHand<string | null>("games", null, (x) => typeof x === "string");
  const [whoOpen, setWhoOpen] = useState(false);
  /** Where who's with you goes, beside the score: the talk reads the room, and says it there. */
  const [beside, setBeside] = useState<HTMLElement | null>(null);
  // A call's line in the chat opens its card.
  useEffect(() => {
    const show = (e: Event) => setGamesOpen(`c:${(e as CustomEvent<string>).detail}`);
    window.addEventListener(SHOW_CALL, show);
    return () => window.removeEventListener(SHOW_CALL, show);
  }, [setGamesOpen]);
  // No clock of yours on the game yet: Watch from, held (BACKLOG 306, the user's answer 3: a game that's on too, the first time in).
  // A game that hasn't begun has nothing to hold.
  // Until ESPN's first answer a game reads as one to come, whatever it is: with its score held, nothing of it's drawn till then. Taken as to come,
  // its whole chat stood there, to the last word, until the answer came and Watch from took its place (2026-12-23).
  // In the room before it begins, you're there live: as it begins you just go on, whether or not its score's held from you. The room gave way to "Watch from" at the very kickoff somebody was
  // waiting for (December 24, 2026; and with scores hidden, till the 27th). It's for whoever was there: back a while after (as long as the cover's for), coming later, saving it to watch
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
  if ((waiting || inTime) && !kept && !hidden && game?.status === "in" && (knowsHow || !inTime)) setKept(() => onAir());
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
  const wentOn = (waiting || seenPre !== null) && (kept?.mode === "live" || (kept?.mode === "synced" && kept.copy === "live")) ? kept : null;
  useEffect(() => {
    if (wentOn) writeClock(key, wentOn);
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
  // Where you'd got to when you skipped to the end (the recap's "You stopped here").
  const [stoppedAt, setStoppedAt] = useState<number | null>(null);
  // Nothing ticks but your own clock while it runs (the game's own clock stops and starts; a play arrives at its broadcast gap).
  const [now, setNow] = useState(() => Date.now());
  // Behind live on your own clock (lane 6 part 43), the moment of the last play you've reached (before the first, the start): a
  // categories game's week is read there, asked again as each play reaches you, never each tick.
  const there = !clock ? -Infinity : clock.mode === "live" ? Infinity : momentOf(clock, now);
  /** As far as anything's shown: where the clock is, but for a moment after it's been moved on. */
  const m = wait === null ? there : Math.min(there, wait);
  const reached = clock?.mode === "synced" && game ? reachedAt(game.plays, m, game.startsAt ?? null) : null;
  // Your games on this matchup with your place in each (the overview's chips); behind live, their tables wait for your moment.
  const yourGamesLive = useYourMatchupGames(model, clock?.mode === "synced", clock?.mode === "live" && game?.status === "in", { at: reached, event });
  /** The clock as of the last tap, for whatever's told before it's drawn. */
  const latest = useRef(clock);
  useEffect(() => {
    latest.current = clock;
  });
  const setClock = (c: GameClock | null) => {
    // The clock and the time it's read at move together: a clock set at a newer time than the last tick would read as earlier.
    setNow(Date.now());
    setKept(c);
    writeClock(key, c);
    latest.current = c;
  };
  // Opened again on one that had run on without them: stopped where they left it, here and wherever else it's read.
  useEffect(() => {
    if (opened.stand) writeClock(key, opened.clock);
  }, [opened, key]);
  /** Since they were last here: covered, or the talk waiting. False where it just goes on. */
  const leave1 = (since: number): boolean => {
    const c = latest.current, gone = c && leftSince(c, since, Date.now());
    if (!gone || !kept || !game || game.status === "pre") return false;
    setClock(gone.clock);
    setStand(gone.stand);
    setMoves([]);
    setWait(null);
    setTv(null);
    return true;
  };
  // The NFL's and NBA's clock, live, runs on between ESPN's updates (nfl-clock.ts, nba-clock.ts): a tick a second while it's on.
  const estimated = ESTIMATED.has(league) && clock?.mode === "live" && game?.status === "in";
  const running = (clock?.mode === "synced" && clock.running) || estimated || (!!stand && stand.is !== "put" && stand.ran.mode === "synced");
  const kind = game ? (gameKind(league, game.sport.periods.regulation) ?? "soccer") : "soccer";
  const onTick = useRef({ last: 0, step: (_: number) => {} });
  useEffect(() => {
    onTick.current.step = (last) => {
      const wall = Date.now(), c = latest.current;
      // (A phone that's been asleep with the page up wakes here first.)
      if (last && wall - last >= GONE_MS && leave1(last)) return;
      // None in it: each break's passed by itself.
      if (game && c?.mode === "synced" && c.running && (c.copy ?? own) === "stream") {
        const at = withNone(kind, game.plays.filter((p) => !p.final), c.at, wall - c.wall);
        if (at - momentOf(c, wall) > 1000) return setClock({ ...c, at: Math.min(at, wall), wall });
      }
      setNow(wall);
    };
  });
  useEffect(() => {
    if (!running) return;
    const held = onTick.current;
    held.last = 0;
    const t = window.setInterval(() => {
      const last = held.last;
      held.last = Date.now();
      held.step(last);
    }, 1000);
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
  // with it running, covered, as on that phone (it had run on to the end by itself and told the whole game).
  const places = useLeftPlaces();
  const [placesSeen, setPlacesSeen] = useState(places);
  if (places !== placesSeen) {
    setPlacesSeen(places);
    const c = kept ? null : readClock(key);
    if (c) {
      const back = cameBack(event, c);
      setKept(back.clock);
      setStand(back.stand);
    }
  }
  // You've had its end here: going back to a moment of it (the recap's lines) is seeing it again, and hides nothing.
  const sawEnd = useRef(false);
  // Where you are, kept as you leave (place.ts): the page hidden or closed, and every 15 s while it's up. Coming back to it, the time
  // you were away is read before anything newer is drawn. Only a clock you hold (`kept`): the stand-in live clock of a game still read
  // as to come is nobody's place, and remembering it forgot your account's place, then saved you as live (the NBA live test's repro
  // of the NFL lane's bug: a new phone, the watch along by its link). Covered, it's the clock as it stopped: you're where you left it till
  // you say (lane 6 part 65: the clock had run on past the end meanwhile, so opening it told your pages and the bell you'd seen it all).
  const beat = useRef(0);
  useEffect(() => {
    if (!game || !clock || !kept) return;
    const remember = (hiding = false) => {
      // Nothing for a while, and this is what woke it: nobody's been here, and what's said of it waits till it's known since when.
      const last = beat.current, c = latest.current;
      beat.current = Date.now();
      if (!c || (last && beat.current - last >= GONE_MS && runsOn(c))) return;
      if (!hiding && document.visibilityState !== "visible") return;
      // A game still read as to come (its first read, before the live one) is no reason to forget where you are.
      if (game.status === "pre") return;
      const v = leftOf(league, game, c, Date.now());
      writeLeft(event, v ? { ...v, wall: Date.now() } : null, { league, flush: hiding, again: sawEnd.current });
    };
    const onVis = () => remember(document.visibilityState === "hidden");
    const onHide = () => remember(true);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pageshow", onVis);
    window.addEventListener("pagehide", onHide);
    remember();
    const t = window.setInterval(() => remember(), 15_000);
    return () => {
      remember(true);
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pageshow", onVis);
      window.removeEventListener("pagehide", onHide);
    };
  }, [game, clock, kept, league, event]);
  // Watching it live here is seeing it (its final shows when it ends, as the strip and the cards do).
  const known = useHideSportsKnown();
  const liveHere = !!game && game.status !== "pre" && clock?.mode === "live" && !away && !heldAsk;
  useEffect(() => {
    if (known && liveHere) noteSeen(event);
  }, [known, liveHere, event]);
  // Watched to the end on your own clock: its score is yours now everywhere (it was "I've watched it"; reaching the end is having
  // watched it), and nothing's kept to come back to.
  const endedOnClock = !!game && (!stand || stand.is === "put") && clock?.mode === "synced" && (game.final || game.status === "post") && game.plays.every((p) => p.final || (playMoment(p) ?? -Infinity) <= m);
  useEffect(() => {
    if (!endedOnClock) return;
    // Watched to its end, so nothing's asked first: a game of yours at your own pace counts it as watched too. Asking went out ahead of telling the
    // server, and the app closed just then never told it.
    void showScore(event, league, { asked: true, lockIn: true });
    if (recording) void setRecording(event, league, false);
    writeLeft(event, null, { league });
  }, [endedOnClock, event, league, recording, setRecording]);
  // The screen stays on (WATCHING, AFTER): one hold until the game's over at your moment, then the shorter one.
  const overForYou = endedOnClock || (!!game && clock?.mode === "live" && (game.final || game.status === "post"));
  useEffect(() => {
    if (overForYou && !away) sawEnd.current = true;
  }, [overForYou, away]);
  // Untouched for twenty minutes, or out of sight and back: asked where they are (the spec's "Asleep"). Stopped, they're where they stopped, and the phone may go dark.
  const { idle } = useTouched({ on: !!kept && !away && !!game && game.status !== "pre" && !overForYou, onIdle: leave1, onBack: leave1 });
  useWakeLock(!overForYou && !away && !idle, WATCHING);
  useWakeLock(overForYou, AFTER);
  useEffect(() => {
    if (!moves.length) return;
    const t = setTimeout(() => setMoves([]), 15_000);
    return () => clearTimeout(t);
  }, [moves]);
  useEffect(() => {
    if (wait === null) return;
    const t = setTimeout(() => (setWait(null), setNow(Date.now())), HELD_MS);
    return () => clearTimeout(t);
  }, [wait]);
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
  // Reddit's game threads (slices 3-4): the teams' subreddits' threads, brought into the chat a comment at a time. Behind live,
  // the kept copy around your moment (whole minutes); live, the newest.
  const win = clock?.mode === "synced" ? redditWindow(momentOf(clock, now)) : null;
  const redditPlace = { league, teams: sides.map((x) => x.abbr ?? "").filter(Boolean), names: sides.map((x) => x.short), at: game?.startsAt ? new Date(game.startsAt).toISOString() : "" };
  const redditAdded = useRedditAdded(redditPlace, ours?.id ?? null, !!redditPlace.at && redditPlace.teams.length > 0, just);
  // Coming in, or gone to another moment of it, all that's been said up to there is asked for at once (1199): a game had its last three minutes, and nothing at all till the next.
  // (On Watch from nobody's said where they are: it's asked for from the start, the likeliest, so its threads are found and being read by then.)
  const stoodAt = useRef<Stood | null>(null);
  const [openAt, setOpenAt] = useState<OpenAt | null>(null);
  const threadOn = !!game && !!redditPlace.at && redditPlace.teams.length > 0 && !!clock && !away && !tv;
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
  // The calls that come up by themselves, and the couch's own beside them (midgame/use-midgame.ts).
  const mid = useMidgame({ league, event, game, sides, moment: away ? -Infinity : m, seen: places[event]?.seen ?? 0, now, over: endedOnClock || (!!game && clock?.mode === "live" && (game.final || game.status === "post")), drawing: !!field?.hold, paused: !!tv || !!stand || gamesOpen !== null || whoOpen, cards: !!gamesOpen?.startsWith("c:"), couchId, just, meId: read.meId || null, matchup: read.matchup, made: dueCalls });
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
    awayMs: null,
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
  const where = unsure ? "" : words.where;
  // What's on the screen is too old to be read as now (back after a while, or no signal): the clock's place says so, and the score and the field step back.
  const old = !unsure && !!clock && !away && started && !atEnd && game.isOld(m);
  const reg = game.sport.periods.regulation;
  const sportId = league.split("/")[0];
  const scores = scoringOf(seenPlays, sides.map((s) => s.id));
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
  const goLive = async (by = over ? 0 : usualBehind("game")) => {
    // Skipping on from your own clock: where you'd got to marks the recap's "You stopped here".
    const was = clock?.mode === "synced" ? { ...clock, at: momentOf(clock, wallClock()) } : null;
    // What a skip passes counts as seen (lane 6 part 59), in every game of yours on it: they've said so, by going. Otherwise
    // showing it asks where that counts it as watched (show-ask.tsx), and Not yet stays where you are.
    if (was) void showScore(event, league, { asked: true, lockIn: true });
    else if (heldAsk && !(await showScore(event, league))) return;
    if (heldAsk && recording) void setRecording(event, league, false);
    if (was && behindMs >= LIVE_MOST) setStoppedAt(was.at);
    here1(onAir(by));
  };
  /** Somewhere they've said they are: nothing's asked any more, and the clock rolls to it. */
  const here1 = (c: GameClock, put = false) => {
    setClock(c);
    setStand(put ? { is: "put" } : null);
    setMoves([]);
    setWait(null);
    setTv(null);
    setJumps((x) => x + 1);
  };

  /* ---- Where you are (the spec's "The clock", 7): what the corner of their television says, and the ways to put it right ---- */
  const real = game.plays.filter((p) => !p.final);
  const copy: Copy = !clock ? own : clock.mode === "live" ? "live" : clock.mode === "synced" && clock.copy ? clock.copy : own;
  /** It's been taken to the start of this one, which hasn't been played yet. */
  const goes = clock?.mode === "synced" && clock.to != null && there < clock.to ? (real.find((p) => playMoment(p) === clock.to) ?? null) : null;
  /** What it says at a moment of theirs. */
  const cornerAt = (at: number): string | null => {
    const p = playAt(real, at);
    if (!p) return null;
    const between = p.half ? null : hereOnClock(screenClock(league, game.plays, p, at) ?? cornerOf(kind, league, p), p, halfAt, elapsedClock(league));
    return between === null ? cornerOf(kind, league, p) : kind === "soccer" ? between.replace(/^Live /, "") : kind === "halves" ? between.replace(/^Q([12])\b/, "H$1") : between;
  };
  const cornerNow = goes ? cornerOf(kind, league, goes) : clock?.mode === "synced" && !atEnd ? (cornerAt(there) ?? where) : last?.half && !atEnd ? cornerOf(kind, league, last) : where;
  const half = cornerNow === "Halftime" && !atEnd;
  const corner = half && halfAt !== null && kind !== "soccer" ? `${periodWords(kind, league, halfAt)} 0:00` : cornerNow;
  const stopped = clock?.mode === "synced" && !clock.running && !atEnd;
  /** Live, or as good as: a stream's minute behind it, never somebody who's been paused for longer. */
  const liveIn = copy === "live" && !stopped && started && !atEnd && behindMs < LIVE_MOST;
  const board = (at: number, guess: number | null = null) => boardAt(kind, league, game.plays, reg, at, guess);
  const openTv = () => {
    if (!clock) return;
    const wall = wallClock(), at = clock.mode === "live" ? wall : momentOf(clock, wall);
    const on = clock.mode === "synced" && clock.to != null && at < clock.to ? atOf(kind, real, at, clock.to).go : null;
    const here = atOf(kind, real, at).i;
    // Somebody who skips the ads is most likely further on than our clock: every break skipped since they last told us.
    setNow(wall);
    const guess = on === null && copy === "rec" && clock.mode === "synced" ? likelyAt(kind, real, at, clock.told ?? { at: clock.at, to: null }) : here;
    setTv({ board: board(at, on ?? (guess > here ? guess : null)), guess: guess > here });
  };
  /** What their television says, as they put it. Nothing moved till now. */
  const setFromTv = (x: { copy: Copy; behind: number; board: Board | null }) => {
    if (!clock || !tv) return;
    const wall = wallClock();
    if (x.copy === "live") {
      keepBehind("game", x.behind);
      // (Done with nothing changed moves nothing.)
      if (!stand && copy === "live" && Math.abs(x.behind - behindMs) < 1000) return;
      return void goLive(x.behind);
    }
    if (x.copy !== own) {
      setOwn(x.copy);
      writeAnswer("game", { copy: x.copy, lengths: {}, counts: false });
    }
    const same = JSON.stringify(x.board) === JSON.stringify(tv.board) && !tv.guess;
    if (same && !stand && clock.mode === "synced") return setClock({ ...clock, copy: x.copy });
    const to = x.board && boardPut(kind, league, game.plays, x.board);
    // (A shootout has no clock to put in: they're where it says.)
    if (!to && !same) return void toast.quiet(NOT_YET);
    if (!to) return setStand(stand ? { is: "put" } : null);
    // Asleep, their television has to be put there too.
    const put = away || stand?.is === "put";
    here1({ ...putClockAt(clock, to, wall), copy: x.copy, running: put ? false : stand ? true : runsOn(clock) } as GameClock, put);
  };
  const moveTo = (c: GameClock, way: number, by = 0) => {
    setMoves((x) => [...x, { way, was: clock!, by }]);
    setClock(c);
    setJumps((x) => x + 1);
  };
  const back30 = () => {
    if (!clock) return;
    const wall = wallClock();
    setWait(null);
    if (copy !== "live") return moveTo(putClockAt(clock, backTo(kind, real, momentOf(clock, wall), clock.mode === "synced" ? clock.to : null), wall), -1);
    const c = nudge(clock, wall, -30_000);
    keepBehind("game", behind(c, wall) ?? 0);
    moveTo(c, -1, (moves.at(-1)?.by ?? 0) + 30_000);
  };
  const skip = () => {
    if (clock?.mode !== "synced") return;
    const wall = wallClock(), at = momentOf(clock, wall), to = onTo(kind, real, at, clock.to);
    if (to) setWait((x) => x ?? at);
    moveTo(to ? putClockAt(clock, to, wall) : clock, 1);
  };
  const undo = () => {
    const was = moves.at(-1);
    if (!was) return;
    setWait(null);
    setClock(was.was);
    if (copy === "live") keepBehind("game", behind(was.was, Date.now()) ?? 0);
    setMoves((x) => x.slice(0, -1));
    setJumps((x) => x + 1);
  };
  const moved = ((x) => (x ? { way: x.way, words: copy === "live" ? `Moved back ${span(x.by)}` : `Now ${corner.replace(/^(Top|Bottom)/, (w) => w.toLowerCase())}` } : null))(moves.at(-1));
  const homeId = (sides.find((s) => s.home) ?? sides[0])?.id ?? "";
  const onWords = copy === "rec" && clock?.mode === "synced" ? nextOn(kind, real, atOf(kind, real, there, clock.to), homeId) : null;
  // Where the clock's got to since they left it: they may have kept up with it. Null once it's over there, which only they can say they saw; and never that it's gone to overtime.
  const ran = stand && stand.is !== "put" ? stand.ran : null;
  const nowWords = ((): string | null => {
    if (!ran) return null;
    if (ran.mode === "live") return over ? null : "Go to live";
    const at = momentOf(ran, now), p = playAt(real, at);
    if (over && real.every((x) => (playMoment(x) ?? -Infinity) <= at)) return null;
    return p && p.period > reg && (last?.period ?? 0) <= reg ? "I kept watching" : `I’m at ${cornerAt(at) ?? "the start"}`;
  })();
  const stayed = () => {
    if (!ran || nowWords === null || ran.mode === "live") return void goLive(nowWords === null ? 0 : undefined);
    here1(ran);
  };

  // Behind live on your own clock, each game as it stands at your moment (lane 6 part 33, the NFL live test's bug 3).
  const yourGames = yourGamesLive.map((g) => {
    const m = model.games.find((x) => x.leagueId === g.leagueId);
    const g2 = atYourMoment(g, at, m ? momentShare(m, g.rows, at, seenOf(m), event) : null, m ? momentRace(m, at, seenOf(m), event) : null);
    if (m?.kind !== "week") return g2;
    // The week over at your moment: this game's final reached and every other game of it final (or called off).
    const over = !!at.over && (m.week?.games ?? []).every((x) => x.id === event || x.final || x.state === "post" || !!x.called);
    return weekEnded(weekHeld(g2, heldIn(m, event)), over);
  });
  // The plays in the talk, each once the field's had time to draw it.
  const drawn = clock?.mode === "synced" ? seenPlays.filter((p) => (playMoment(p) ?? -Infinity) <= m - DRAWN_MS) : field?.hold ? seenPlays.slice(0, -1) : seenPlays;
  const told = toldPlays(league, drawn, sides);
  // Every play you've reached, newest first, and the numbers: a line each under your games, opened in the same sheet.
  // (Round 2m's feed: what changed the score as lines, newest first; every play one tap away.)
  const playsEl = (
      <section data-sport-feed className="-mx-4 mt-1">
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
  );
  /** The results, with one of your games' first where that's the one that was tapped. */
  const resultsOf = gamesOpen?.startsWith("results:") ? gamesOpen.slice(8) : null;
  const resultsEl = !atEnd ? null : (
    <>
      {atEnd && sides.length === 2 && <EndStrip league={league} sides={[sides[0], sides[1]]} plays={seenPlays} score={st.score} regulation={reg} periodWord={game.sport.periods.word} />}
      {(
        <Recap
          league={league}
          event={event}
          plays={game.plays}
          sides={sides}
          score={st.score}
          couchId={couchId}
          alone={just ? alone : null}
          mine={model.games.filter((g) => g.you.playing).map((g) => ({ seasonId: g.seasonId, leagueId: g.leagueId, episode: g.episode }))}
          focus={resultsOf && resultsOf !== "calls" ? resultsOf : null}
          startsAt={startedAt != null ? new Date(startedAt).toISOString() : null}
          stoppedAt={stoppedAt}
          text={text}
          onWatchFrom={(at) => {
            setStoppedAt(null);
            setGamesOpen(null);
            here1({ ...putClockAt(live(), { at, to: null }, Date.now()), copy: own } as GameClock);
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
          yours={yourCalls.length > 0 ? <div className="mx-4 mt-2"><CallsHere answers={yourCalls} rows={byPoints ? night : []} byPoints={byPoints} league={league} /></div> : null}
        />
      )}
      {playsEl}
    </>
  );
  // A call just made on the game that you're not in yet (three minutes, at your moment).
  const hereT = clock?.mode === "live" ? now : m;
  const waitingCall = dueCalls.calls.find((g) => !g.you?.playing && g.call!.at <= hereT && hereT - g.call!.at < 3 * 60_000 && (dueCalls.stateOf(g.leagueId) ?? "open") === "open") ?? null;
  const [right, decided] = [you?.right ?? 0, you?.of ?? 0];
  const ranked = night.filter((r) => r.place != null).length;
  // Never ahead of your bank: a win still on its way up to it would say so by the place.
  const place = byPoints && ranked > 1 && you?.place && (you.bank == null || you.bank === mid.bank) ? ordinalOf(you.place) : null;
  const callsNext = nextWords(mid);
  /** A line on the grass you've something on. */
  const askedLine = mid.running.map((w) => (w.item.make ? lineOn(w.item.make, sides[1]?.id) : null)).find((x) => x != null);
  const picked = pickedSides(model);
  const playsCount = seenPlays.filter((p) => !p.final && p.text).length;
  const on = started && clock?.mode === "live" && !atEnd, inIt = !pass && !ended;

  // ---- your night, and what's behind it (watch/night.tsx, night.tsx) ----
  const next = mid.on && mid.asks && !atEnd ? nextWords(mid) : null;
  const says: YourNight =
    yourNightOf(yourGames) ??
    (mid.points
      ? { lead: "Points", n: mid.bank, of: place ? `${place} of ${ranked}` : "", under: next ?? "Your calls" }
      : decided
        ? { lead: "Right", n: right, of: `of ${decided}`, under: next ?? "Your calls" }
        : { lead: yourCalls.length ? "Your calls" : "Plays and stats", n: null, of: "", under: next ?? (yourCalls.length ? `${yourCalls.length} on this game` : playsCount ? `${playsCount} ${playsCount === 1 ? "play" : "plays"} so far` : null) });
  const root = atEnd ? null : rootIn(yourGames, matchupGames, sides, league);
  const openDeal = () => {
    setGamesOpen(null);
    openSip({
      place: { league, event, couchId },
      name,
      when: gameDay(game.startsAt ? new Date(game.startsAt).toISOString() : null),
      on: { league },
      couch: (couch?.members ?? []).map((m) => ({ id: m.userId, name: m.name })),
      at: () => ((c) => (!c || c.mode === "live" ? Date.now() : momentOf(c, Date.now())))(latest.current),
      onWatch: () => {},
    });
  };
  /** A call somebody's made that you aren't in yet: the first thing under your games, while it's open. */
  const askOf = (id: string) => dueCalls.calls.find((g) => g.leagueId === id) ?? null;
  const more: More[] = [
    ...(waitingCall && !mid.up ? [{ id: `c:${waitingCall.leagueId}`, mark: <MessageCircleQuestion className="size-6" aria-hidden />, name: `${waitingCall.call!.by} asks`, under: waitingCall.call!.text, right: <b className="flex-none rounded-[3px] bg-secondary px-3.5 py-2.5 text-row font-bold">Answer</b>, onTap: () => setGamesOpen(`c:${waitingCall.leagueId}`) }] : []),
    ...(yourCalls.length || mid.here
      ? [{
          id: "calls",
          mark: <MessageCircleQuestion className="size-6" aria-hidden />,
          name: "Your calls",
          under: mid.points ? `${mid.bank} points${place ? `, ${place} of ${ranked}` : ""}` : decided ? `${right} of ${decided} right` : yourCalls.length ? `${yourCalls.length} on this game` : (next ?? "None yet"),
          card: <CallsHere bare answers={yourCalls} rows={night} byPoints={byPoints} league={league} switches={mid.here ? <CallSwitches mid={mid} league={league} /> : null} open={mid.letGo ? { ask: mid.letGo.view.short, onAnswer: () => (setGamesOpen(null), mid.reopen()) } : null} />,
        }]
      : []),
    ...(playersNow.played.length ? [{ id: "players", mark: <Users className="size-6" aria-hidden />, name: "Players", under: playersSaid(league, game, playersNow, st.lines), card: <PlayersCard league={league} game={game} sides={sides} now={playersNow} lines={st.lines} here={started && last ? here : null} /> }] : []),
    { id: "plays", mark: <List className="size-6" aria-hidden />, name: "Plays", under: playsCount ? `${playsCount} so far` : "None yet", card: playsEl },
    ...(sides.length === 2 ? [{ id: "stats", mark: <ChartColumn className="size-6" aria-hidden />, name: "Stats", under: started ? "Both teams, side by side" : "Both teams, going in", card: <div className="-mx-4"><WatchStats league={league} event={event} sides={sides} game={game} st={st} seen={seenPlays} live={clock?.mode === "live"} atEnd={atEnd} fold={statsFold} yours={yourSide} /></div> }] : []),
    ...(inIt && couchId && !just ? [{ id: "make", mark: <Gamepad2 className="size-6" aria-hidden />, name: "Make a game", under: "Something your friends call, on this one", onTap: () => (setGamesOpen(null), openMakeGame({ league, event, sip: openDeal })) }] : []),
    ...(inIt ? [{ id: "sip", mark: <GlassWater className="size-6" aria-hidden />, name: "Take a sip", under: "When it happens, everybody drinks", onTap: openDeal }] : []),
  ];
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

  const besideIt = (
    <span className="min-w-0 flex-1">
      {atEnd ? (
        <b className="type-caption block text-num-lead">Final</b>
      ) : liveIn && !lost && !old ? (
        <span className="flex h-5 items-center gap-1.5 text-detail font-bold">
          <RefreshDot dot="bg-live" ring="text-live" askedAt={game.askedAt} nextAt={game.nextAt} />
          Live
        </span>
      ) : null}
      {/* (Who's with you, said by the talk: it's what reads the room.) */}
      <span ref={setBeside} className="block min-w-0" />
    </span>
  );
  // While a scoring play is drawn, the score it brings comes with the ball (the field holds the one before it till then).
  const title = (
    <Score league={league} sides={sides} score={scoresOpen ? { ...score, ...(atEnd || stopped ? {} : field?.hold) } : null} yours={picked} over={atEnd} old={old}>
      {besideIt}
    </Score>
  );
  const nowDown = downOf(field, sides);
  const plate = !clock || atEnd ? null : old ? <span className="pr-1 text-detail"><CatchingUp signal={lost} /></span> : !started ? (game.asOf != null && startedAt !== null ? <Plate>{StartWord(league)}</Plate> : null) : half && kind !== "soccer" ? <Plate>Half</Plate> : kind === "baseball" && (goes ?? last) ? <Outs play={(goes ?? last)!} sides={sides} /> : nowDown ? <Down down={nowDown} /> : null;
  const head = {
    "data-sport-live-top": "",
    "data-sport-moment": Number.isFinite(m) ? Math.round(m) : undefined,
    "data-sport-clock": clock?.mode ?? "none",
    "data-sport-copy": clock ? copy : undefined,
    "data-stand": stand?.is,
  };
  const tvSheet = tv && <GameTv copy={copy === "live" && game.status !== "in" ? own : copy} airing={game.status === "in"} behind={copy === "live" ? Math.round(behindMs / 1000) * 1000 : usualBehind("game")} board={tv.board} guess={tv.guess} onDone={setFromTv} onClose={() => setTv(null)} />;
  if (away)
    return (
      <Layer label={`Live: ${name}`}>
        <div {...head} className="absolute inset-0">
          <Away title={<Marks league={league} sides={sides} />} by={<span className="mt-1 block text-detail text-muted-foreground">The score&rsquo;s covered too</span>} at={corner || "the start"} now={nowWords} all="Hold to see how it ended" onBack={() => setStand({ is: "put" })} onNow={stayed} onAll={() => void goLive(0)} onOther={openTv} onLeave={onClose} />
        </div>
        {tvSheet}
      </Layer>
    );
  // The last thing there was: what they'll see on their television as they put it back there.
  const lastSeen = [...seenPlays].reverse().find((p) => !p.final && p.text && !isStop(p));

  return (
    <Layer label={`Live: ${name}`}>
      {/* Where you are (watch/parts.tsx): the score and the game's clock, stopped, or over. */}
      <div {...head} className="relative z-[16] flex-none bg-background">
        {atEnd && stand?.is !== "gone" ? (
          <Ended title={title} by={null} results="See the results" over="" onResults={() => setGamesOpen("results")} onOver={() => {}} onLeave={onClose} />
        ) : stopped && stand?.is !== "gone" ? (
          <Stopped
            title={title}
            by={null}
            time={corner || "The start"}
            word={stand ? "Put your TV at" : "Paused"}
            under={lastSeen ? playWords(lastSeen.text) : undefined}
            onSet={stand ? undefined : openTv}
            onGo={() => {
              setStand(null);
              setClock(resume(clock, Date.now()));
            }}
            onLeave={onClose}
            // (Said the same whether or not it's over: that it is says there was no overtime.)
            done={stand ? null : "finish watching"}
            onDone={() => (over ? void goLive(0) : onClose())}
          />
        ) : (
          <Head
            title={title}
            by={null}
            time={corner}
            over={plate}
            far={null}
            jumps={jumps}
            onWho={clock && !unsure ? () => setWhoOpen(true) : null}
            onTime={clock && started ? openTv : null}
            onPause={clock && started && !stand ? () => setClock(pause(clock, Date.now())) : null}
            onLeave={onClose}
            attrs={{ "data-sport-sync": "", "data-sport-where": corner }}
          />
        )}
      </div>

      {!clock && !unsure && (
        // Watch from (BACKLOG 306): what their television says up front, set to the start, and one button. Nothing of the game shown until you start.
        <WatchFrom
          key={event}
          league={league}
          kind={kind}
          plays={game.plays}
          regulation={reg}
          firstMoment={firstMoment}
          over={over}
          live={game.status === "in" && !recording}
          airing={game.status === "in"}
          own={own}
          usual={usualBehind("game")}
          held={heldAsk}
          waiting={{
            said: whoSaid(room, event),
            subs: [...new Set((reddit.read?.threads ?? []).map((t) => t.sub))],
            games: myGames,
          }}
          door={door}
          onStart={(to, how) => {
            setOwn(how);
            writeAnswer("game", { copy: how, lengths: {}, counts: false });
            here1({ ...putClockAt(live(), to, Date.now()), copy: how } as GameClock);
          }}
          onLive={(by) => {
            keepBehind("game", by);
            void goLive(by);
          }}
          onEnd={() => void goLive(0)}
        />
      )}
      {unsure && (
        // Said once it's taken a moment: most answers are in before it would be read.
        <p data-sport-unsure role="status" className="mx-4 mt-24 animate-[mid-fade_.2s_.7s_both] text-center text-detail text-muted-foreground">
          {game.failures > 0 ? <>The game isn&rsquo;t answering yet. Trying again</> : <>Getting the game&hellip;</>}
        </p>
      )}
      {/* Your night: how you stand and who to root for, and your games, the plays and the numbers behind a tap on it. What isn't read yet holds its place, without a word. */}
      {clock && (!model.ready && model.couchId ? <div aria-busy data-wa-waiting="yours" className="mx-3 mt-1 h-[60px] flex-none animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" /> : <div className="-mt-1.5 flex flex-none flex-col"><YourNightRow says={says} root={root} onOpen={() => setGamesOpen("")} /></div>)}
      {/* Where the game stands at your moment: the field, the diamond, the court or the rink (live-strip.tsx); before the first play, the matchup and when it starts or how it stands. */}
      {clock && (
        <div data-sport-field hidden={stopped} data-old={old || undefined} className={`mt-1.5 flex-none [&>section]:mt-0 ${STEP} ${old ? OLD : ""}`}>
          {/* Over at your moment, the last play's there a moment longer, and then it's gone (end-strip.tsx): the final's at the top, the rest behind its button. */}
          <Stage
            over={atEnd && sides.length === 2}
            field={
              <div className="relative">
                <SpotStrip sides={sides} plays={goes ? seenPlays.slice(0, seenPlays.findLastIndex((p) => !isStop(p)) + 1) : seenPlays} lines={st.lines} people={game.people} onField={setField} rest={{ sport: sportId, words: restWords, matchup: name }} />
                {askedLine != null && seenPlays.length > 0 && <LineAt yard={askedLine} />}
              </div>
            }
            end={null}
          />
        </div>
      )}

      {clock && (
        <LiveChat
          names={surnames(Object.values(game.people).map((x) => x.name))}
          sides={sides}
          beside={beside}
          whoOpen={whoOpen}
          onWho={setWhoOpen}
          where={started ? corner || where : where}
          told={told}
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
          paused={!!tv}
          stamp={(at) => gameTimeAt(league, game.plays, at)}
          over={atEnd}
          mid={mid}
          tally={atEnd && mid.up?.phase !== "tally" && mid.up?.phase !== "result" ? night : []}
          byPoints={byPoints}
          onCalls={() => setGamesOpen("calls")}
          late={
            started && !atEnd && !stopped && !stand && !unsure ? (
              <Late words={copy === "live" ? (behindMs >= 15_000 ? `${span(behindMs)} behind live, like your TV` : "As it happens") : null} moved={moved} onSoon={back30} onUndo={moves.length ? undo : null} onSet={openTv} skip={onWords === null ? null : { words: onWords, widest: WIDEST[kind], onTap: skip }} />
            ) : null
          }
          gone={stand?.is === "gone" ? <Gone at={corner || "the start"} now={nowWords ?? "I saw it end"} onBack={() => setStand({ is: "put" })} onNow={stayed} /> : null}
        />
      )}
      {clock && gamesOpen !== null && (atEnd && gamesOpen.startsWith("results") ? (
        <Sheet open onOpenChange={(o) => !o && setGamesOpen(null)} title="Results" back={{ label: "Your games", onClick: () => setGamesOpen("") }}>
          <div data-sport-results className="-mx-4">{resultsEl}</div>
        </Sheet>
      ) : askOf(gamesOpen.slice(2))?.call ? (
        ((g) => (
          <Sheet open onOpenChange={(o) => !o && setGamesOpen(null)} title={g.call!.byId === self.id ? "Your call" : `${g.call!.by}’s call`} back={{ label: "Your games", onClick: () => setGamesOpen("") }}>
            <CallCard key={g.leagueId} bare league={league} leagueId={g.leagueId} couchId={couchId} sides={sides} text={g.call!.text} by={{ name: g.call!.by, userId: g.call!.byId, mine: g.call!.byId === self.id }} when={gameTimeAt(league, game.plays, g.call!.at) ?? "Pre"} at={clock.mode === "live" || !Number.isFinite(m) ? null : Math.round(m)} beat={seenPlays.length} stood={mid.stoodOf(g.leagueId)} />
          </Sheet>
        ))(askOf(gamesOpen.slice(2))!)
      ) : (
        <GamesSheet
          games={yourGames.flatMap((g) => ((it) => (it ? [{ id: g.leagueId, name: kindOf(g.name), line: <SportLine g={g} it={it} sides={sides} league={league} at={at} onOpen={() => setGamesOpen(atEnd ? `results:${g.leagueId}` : g.leagueId)} /> }] : []))(matchupGames.find((x) => x.leagueId === g.leagueId)))}
          more={more}
          open={/^(results|c:)/.test(gamesOpen) ? null : gamesOpen || null}
          door={(id) => ((it) => it && <OneGame it={it} league={league} event={event} sides={sides} on={on} held={clock.mode === "synced"} at={at} reached={reached} />)(matchupGames.find((x) => x.leagueId === id))}
          onOpen={(id) => setGamesOpen(id ?? "")}
          onClose={() => setGamesOpen(null)}
        />
      ))}
      {tvSheet}
    </Layer>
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


/** The chat's call line asking for its card (SportLive listens, and opens it in the sheet). */
const SHOW_CALL = "gys-show-call";
function showCall(leagueId: string): boolean {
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


/** Where in the game you were when you said something (your own clock's moment), kept for the visit: yours show at it. */
const saidAtMoment = new Map<string, number>();

/** A GIF in the talk, as a show's has one (show/watch-along.tsx). */
const SaidGif = ({ g }: { g: Pick<GifHit, "url" | "w" | "h" | "title"> }) => (
  // eslint-disable-next-line @next/next/no-img-element -- a GIF from its own hosts
  <img data-said-gif src={g.url} alt={g.title || "GIF"} className="mt-0.5 block max-h-[120px] w-[150px] max-w-full rounded-[4px] object-cover" style={{ aspectRatio: `${g.w} / ${g.h}` }} />
);

/** Who's with you, under them: what else there is to do about it. */
const WHO_ROW = `nd-press flex min-h-[64px] w-full items-center gap-3 border-t border-border px-4 text-left ${RING}`;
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
  /** How late the talk runs and the ways to put the clock right, over it; and where they've been gone, asked where it would go on. */
  late: React.ReactNode;
  gone: React.ReactNode;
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
  /** Where who's with you is said, beside the score; and the sheet of them, open. */
  beside: HTMLElement | null;
  whoOpen: boolean;
  onWho: (open: boolean) => void;
  /** What your television says. */
  where: string;
  /** What's happened, a line each (lib/sports/talk-plays.ts). */
  told: ToldPlay[];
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
  const inHere = (room?.here ?? []).map((h): Beside => ({ id: h.userId, name: h.name, at: null, ...placeOf(h), guest: (h.guest && letters.row(h.userId)) || undefined }));
  function placeOf(h: NonNullable<RoomChat["here"]>[number]): Pick<Beside, "ahead" | "state"> {
    const going = h.live || h.running;
    if (h.agoMs >= PRESENT_MS) return { ahead: 0, state: going ? "lost" : "paused" };
    if (!going) return { ahead: 0, state: "paused" };
    return { ahead: (h.live ? wall : (h.at ?? 0) + h.agoMs) - (p.live || !Number.isFinite(p.moment) ? wall : p.moment), state: "on" };
  }
  const withYou = [...inHere, ...letters.away(inHere.map((h) => h.id))];
  const signal = useSignalLine(p.mid.missed);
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
  for (const t of p.told) lines.push({ key: `p:${t.play.id}`, place: playMoment(t.play) ?? 0, when: "", fresh: false, node: <TalkPlay t={t} abbr={p.sides.find((x) => x.id === t.team)?.abbr ?? null} /> });
  // Where it starts, under what people said before it (1200).
  const startsAt = p.startsAt;
  if (startsAt != null && p.started && (p.live || p.moment >= startsAt) && reached.said.length && reached.said[0].place < startsAt) lines.push({ key: "begins", place: startsAt, when: "", fresh: false, node: <Begins>{StartWord(p.league)}</Begins> });
  lines.sort((a, b) => a.place - b.place);
  // Whose thread a comment's from: its team's colour, and your own team's a little ahead.
  const tints = Object.fromEntries(p.sides.flatMap((x) => ((s) => (s ? [[s.toLowerCase(), x.color]] : []))(subredditOf(p.league, x.abbr))));
  const yourTeam = follows?.teams.find((x) => p.sides.some((s) => s.id === x.id));

  const talkPane = useRef<HTMLDivElement>(null);
  const talkList = useRef<HTMLOListElement>(null);

  // Not in it any more: that, and why, is the last thing there.
  if (p.ended) lines.push({ key: "ended", place: Infinity, when: "", fresh: true, node: <EndedPlate {...p.ended} /> });

  /** Who can join, opened (the letters' own sheet). */
  const [asking, setAsking] = useState(false);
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
      {p.beside && createPortal(<WithLine here={withYou} door={p.door} signal={signal} />, p.beside)}
      {p.whoOpen && (
        <WithYou
          at={null}
          on={p.where}
          here={withYou}
          door={letters.on || p.onLeave ? null : p.door}
          onGo={null}
          onClose={() => p.onWho(false)}
          more={
            <>
              {elsewhere && !p.onLeave && !p.ended && (
                <button type="button" data-watch-elsewhere onClick={() => (p.onWho(false), elsewhere.go())} className={WHO_ROW}>
                  <span className="min-w-0 flex-1">
                    <b className="block text-body font-bold leading-tight">Watch with somebody else</b>
                    <span className="mt-0.5 block text-detail text-muted-foreground">A private room, or a public one</span>
                  </span>
                  <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
                </button>
              )}
              {letters.on ? (
                <WhoCan door={p.door} on={letters.on} onOpen={() => (p.onWho(false), setAsking(true))} className={WHO_ROW} />
              ) : (
                p.onLeave && (
                  <button type="button" data-leave onClick={() => (p.onWho(false), p.onLeave!())} className={WHO_ROW}>
                    <b className="min-w-0 flex-1 text-body font-bold">Leave</b>
                    <LogOut className="size-5 flex-none text-muted-foreground" aria-hidden />
                  </button>
                )
              )}
            </>
          }
        />
      )}
      {letters.on && <ComeInSheet open={asking} onOpenChange={setAsking} door={p.door} on={letters.on} />}
      {!typing && p.late}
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
        left={null}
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
        over={
          p.mid.here ? (
            <>
              <MidPlate mid={p.mid} sides={p.sides} league={p.league} onCalls={p.onCalls} />
              <Riding mid={p.mid} sides={p.sides} league={p.league} onOpen={p.onCalls} />
            </>
          ) : null
        }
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

      {p.gone}
      {p.byPoints ? <CallTally label="Tonight:" rows={topOf(p.tally).map((r) => ({ ...r, points: r.bank ?? 0 }))} /> : <CallTally rows={p.tally.map((r) => ({ ...r, points: r.right }))} />}

      {sips && <SipFoot place={sipPlace} at={sipAt} hidden={typing || p.paused || p.over} />}
      {sips && <SipEnd place={sipPlace} over={p.over} name={p.name} on={{ league: p.league }} game />}
      {/* What you say (its emoji and GIFs in the box's end, till there's something to send). Nothing once you aren't in it. */}
      <form
        hidden={!!p.ended}
        data-toast-floor
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className={`relative z-20 flex-none items-center gap-2 border-t border-border bg-background px-4 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2 [[data-sip-foot]+&]:border-t-0 ${p.ended ? "hidden" : "flex"}`}
      >
        {/* Send is in the box, as it is on a show and in a room. */}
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
      </form>
    </>
  );
}
