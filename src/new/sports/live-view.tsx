"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { ChevronRight, Clock3, ExternalLink, Gamepad2, Send, SlidersHorizontal, X } from "lucide-react";
import { behind, clockAtMoment, live, momentAtClock, momentAtHalf, momentOf, pause, playMoment, resume, setTo, startAt, type GameClock } from "@/lib/sports/clock";
import { sportOf } from "@/lib/sports";
import { BEHIND_EVERY_MS, EVERY_MS, LiveGame } from "@/lib/sports/live";
import { liveNflClock, nflSeconds } from "@/lib/sports/nfl-clock";
import { estimateNbaClock, nbaSeconds } from "@/lib/sports/nba-clock";
import { TeamSport, type GameState, type Play } from "@/lib/sports/sport";
import { useCouchGames, useGamesQuestions, profileApi, redditWindow, useAfterProfile, useProfile, useCurrentCouch, useEpisodeGames, useHome, useLeagueRoom, useMySportsGames, useRedditGame, useRoomActions, useSeasonsGames, useSetRecording, useSportsRecordings, useTeamSchedule } from "../data";
import type { RedditComment } from "@/lib/server/reddit";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Layer } from "../ui/live-layer";
import { Avatar } from "../ui/bars";
import { usePushedPage } from "../ui/page";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { TeamMark } from "./parts";
import { SpotStrip, type FieldState, type Side } from "./live-strip";
import { clockSecs, countsDown, elapsedClock, gameTimeAt, mmss, periodSeconds, scoringOf, tvSeconds, whenOf } from "./play-words";
import { readLeft, writeLeft, type Left } from "./place";
import { AWAY_MS, Recap, WatchFrom, WelcomeBack } from "./watch-from";
import { CallCard, CallTally, tallyOf, useGameCalls } from "./call-card";
import { openMakeGame } from "./make-open";
import { periodOf } from "./scorebug";
import { noteSeen, showScore, useGameScore, useHideSports, useHideSportsKnown, useSeenGame, useShownScores } from "./scores";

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
          <p className="text-[15px] text-muted-foreground">No game to watch along with here.</p>
          <button type="button" onClick={onClose} className="h-11 rounded-[4px] px-4 font-bold outline-1 -outline-offset-1 outline-border">
            Back
          </button>
        </div>
      </Layer>
    );
  }
  return <SportLive key={`${g.league}:${g.event}`} league={g.league} event={g.event} onClose={onClose} />;
}

/** The game on the phone: ESPN's summary through our proxy (live-proxy.ts), asked every 15 s while the screen's visible. */
export function useLiveGame(league: string, event: string): LiveGame | null {
  // A small store over the poller: each answer moves its version, and the view draws again.
  const [hub] = useState(() => {
    const listeners = new Set<() => void>();
    let version = 0;
    const sport = sportOf(league);
    const game =
      sport instanceof TeamSport
        ? new LiveGame({ sport, league, event, visible: () => document.visibilityState === "visible", onChange: () => (version++, listeners.forEach((l) => l())) })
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
/** The split between the game and the chat (the user, 2026-11-29: "we should have the adjustable split"): the game's share of the
 *  two, 60% unless you've dragged it, kept on this phone for every game. Never below 20% either way. */
const SPLIT_KEY = "gys-live-split";
const SPLIT_DEFAULT = 0.6;
const clampSplit = (x: number) => Math.min(0.8, Math.max(0.2, x));
function readSplit(): number {
  try {
    const v = Number(localStorage.getItem(SPLIT_KEY));
    return v > 0 && v < 1 ? clampSplit(v) : SPLIT_DEFAULT;
  } catch {
    return SPLIT_DEFAULT;
  }
}
function writeSplit(v: number) {
  try {
    if (v === SPLIT_DEFAULT) localStorage.removeItem(SPLIT_KEY);
    else localStorage.setItem(SPLIT_KEY, String(v));
  } catch {
    // A private window: the split lasts the visit.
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

const halfName = (inning: number, half: "top" | "bottom") => `${half === "top" ? "Top" : "Bottom"} ${ordinalOf(inning)}`;

function SportLive({ league, event, goLive: openLive = false, onClose }: { league: string; event: string; goLive?: boolean; onClose: () => void }) {
  const game = useLiveGame(league, event);
  const sides = useSides(league, game);
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  // Every play by default (the user, 2026-11-29); Just the scores narrows it.
  const [all, setAll] = useState(true);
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
  const [split, setSplit] = useState(readSplit);
  // A call's line in the chat brings its card in the strip into view (348 e: one card to answer, the strip's): the game's pane opened
  // to at least half if the chat had been dragged up over it, then the card scrolled to.
  useEffect(() => {
    const show = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      setSplit((x) => Math.max(x, 0.5));
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>(`[data-strip-call="${CSS.escape(id)}"]`);
        el?.scrollIntoView({ block: "nearest", inline: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      });
    };
    window.addEventListener(SHOW_CALL, show);
    return () => window.removeEventListener(SHOW_CALL, show);
  }, []);
  // No clock of yours on the game yet: Watch from, held (BACKLOG 306, the user's answer 3: a game that's on too, the first time in).
  // A game that hasn't begun has nothing to hold.
  const clock: GameClock | null = kept ?? (game?.status === "pre" ? live() : null);
  // The score held for you here (hidden, watching it as if live, or a final you haven't seen): Go live and Skip to the end ask first.
  // Its start: ESPN's, else its first play's (a summary without a date still says when it began).
  const startedAt = game?.startsAt ?? game?.plays.map(playMoment).find((x): x is number => x != null) ?? null;
  const sc = useGameScore(game ? { id: event, at: startedAt != null ? new Date(startedAt).toISOString() : null, state: game.status, final: game.final } : null);
  // Here a final you haven't seen asks first at any age (one tap), not only in its first 36 hours as the cards hold it.
  const seenIt = useSeenGame(event);
  const heldAsk = hidden || sc.unseen || (!!game && (game.final || game.status === "post") && !seenIt);
  // Back after a while away with the clock running (BACKLOG 306): held under Welcome back until you say. Read as the view opens
  // (the app opened again on it) and as the page comes back (below).
  const [away, setAway] = useState<{ ms: number; left: Left } | null>(() => {
    const was = readLeft(event);
    const c = readClock(key);
    if (!was || !c || was.moment == null || !was.running) return null;
    const runs = c.mode === "live" || (c.mode === "synced" && c.running);
    return runs && Date.now() - was.wall >= AWAY_MS ? { ms: Date.now() - was.wall, left: was } : null;
  });
  // Where you'd got to when you skipped to the end (the recap's "You stopped here").
  const [stoppedAt, setStoppedAt] = useState<number | null>(null);
  // Nothing ticks but your own clock while it runs (the game's own clock stops and starts; a play arrives at its broadcast gap).
  const [now, setNow] = useState(() => Date.now());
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
  // Where you are, kept as you leave (place.ts): the page hidden or closed, and every 15 s while it's up. Coming back to it, the time
  // you were away is read before anything newer is drawn.
  useEffect(() => {
    if (!game || !clock) return;
    const remember = (hiding = false) => {
      if (!hiding && document.visibilityState !== "visible") return;
      const v = leftOf(league, game, clock, Date.now());
      writeLeft(event, v ? { ...v, wall: Date.now() } : null, { league, flush: hiding });
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") return remember(true);
      const was = readLeft(event);
      const runs = clock.mode === "live" || (clock.mode === "synced" && clock.running);
      if (was && runs && was.running && was.moment != null && Date.now() - was.wall >= AWAY_MS) setAway({ ms: Date.now() - was.wall, left: was });
      remember();
    };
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
  }, [game, clock, league, event]);
  // Watching it live here is seeing it (its final shows when it ends, as the strip and the cards do).
  const known = useHideSportsKnown();
  const liveHere = !!game && game.status !== "pre" && clock?.mode === "live" && !away && !heldAsk;
  useEffect(() => {
    if (known && liveHere) noteSeen(event);
  }, [known, liveHere, event]);
  // Watched to the end on your own clock: its score is yours now everywhere (it was "I've watched it"; reaching the end is having
  // watched it), and nothing's kept to come back to.
  const endedOnClock = !!game && clock?.mode === "synced" && (game.final || game.status === "post") && game.plays.every((p) => p.final || (playMoment(p) ?? -Infinity) <= momentOf(clock, now));
  useEffect(() => {
    if (!endedOnClock) return;
    showScore(event, league);
    if (recording) void setRecording(event, league, false);
    writeLeft(event, null, { league });
  }, [endedOnClock, event, league, recording, setRecording]);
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
  if (!game) {
    return (
      <Layer label="Live">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-[15px] text-muted-foreground">This sport doesn&rsquo;t have a live view yet.</p>
          <button type="button" onClick={onClose} className="h-11 rounded-[4px] px-4 font-bold outline-1 -outline-offset-1 outline-border">
            Back
          </button>
        </div>
      </Layer>
    );
  }
  const m = !clock ? -Infinity : clock.mode === "live" ? Infinity : momentOf(clock, now);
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
  // Behind live, the clock on your screen (running between plays toward the next one); live, the last play's.
  const synced = clock?.mode === "synced" && !!last && !last.half ? (screenClock(league, game.plays, last, m) ?? whenOf(league, last)) : null;
  // At the half on your own clock (the end of the half's last period, its clock at 0:00): Halftime, as live says it.
  const halfAt = game.sport.periods.regulation % 2 === 0 ? game.sport.periods.regulation / 2 : null;
  // Live: ESPN's own game clock (its scoreboard runs ahead of the last play's time, as its score does).
  const liveClock = sit?.status === "in" && sit.period != null && sit.clock ? `${periodOf(league, sit.period, false, null).short} ${clockEstimate(league, sit, last, game, now) ?? sit.clock}` : null;
  const here = !last ? liveClock : synced ? (last.period === halfAt && / 0:00$/.test(synced) && !elapsedClock(league) ? "Halftime" : synced) : (liveClock ?? whenOf(league, last));
  // Nothing said until ESPN's first answer is in (a game on would read "Starts soon" for a moment).
  const over = game.final || game.status === "post";
  const where = !clock
    ? over
      ? "Final"
      : started
        ? "On now"
        : "Your clock"
    : away
      ? "Held"
      : game.asOf == null
      ? ""
      : atEnd
      ? "Final"
      : !started
        ? game.startsAt
          ? `Starts ${new Date(game.startsAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`
          : "Starts soon"
        : sit?.half
          ? "Halftime"
          : (here ?? "Starting");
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
  const stateWord = !clock
    ? over
      ? "Not watched"
      : started
        ? "Live"
        : "Not started"
    : away
      ? `Away ${Math.round(away.ms / 60_000)} min`
      : clock.mode === "live"
      ? atEnd
        ? "Over"
        : "Live"
      : clock.mode === "synced" && !clock.running
        ? "Paused"
        : behindMs < 60_000 || behindMs >= 24 * 3_600_000
          ? "Your clock"
          : behindMs < 3_600_000
            ? `${Math.round(behindMs / 60_000)} min behind`
            : `${Math.floor(behindMs / 3_600_000)} h ${Math.round((behindMs % 3_600_000) / 60_000)} min behind`;
  const firstMoment = (() => {
    const t = game.plays.map(playMoment).find((x): x is number => x != null);
    return t != null ? t - 1000 : null;
  })();
  const goLive = () => {
    if (heldAsk) {
      showScore(event, league);
      if (recording) void setRecording(event, league, false);
    }
    // Skipping on from your own clock: where you'd got to marks the recap's "You stopped here".
    const was = clock?.mode === "synced" ? { ...clock, at: momentOf(clock, Date.now()) } : null;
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
            const plain = <TeamMark abbr={s.abbr} color={s.color} size="sm" team={`team:${league}:${s.id}`} />;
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
        <div className="min-w-0 text-right">
          <b data-sport-where className="type-caption block whitespace-nowrap text-[17px] leading-tight">{where}</b>
          <small data-sport-clock={clock?.mode ?? "none"} className="flex items-center justify-end gap-1.5 whitespace-nowrap text-[13px] text-muted-foreground">
            {clock?.mode === "live" && !atEnd && started && <RefreshDot dot="bg-live" ring="text-live" askedAt={game.askedAt} nextAt={game.nextAt} />}
            {clock?.mode === "synced" && <RefreshDot dot={clock.running ? "bg-good" : "bg-muted-foreground"} ring={clock.running ? "text-good" : "text-muted-foreground"} askedAt={game.askedAt} nextAt={game.nextAt} />}
            {stateWord}
          </small>
        </div>
        <button type="button" data-sport-sync aria-label="Where you are in the game" onClick={() => setSync(true)} disabled={!started} className="grid size-11 place-items-center rounded-full outline-1 -outline-offset-1 outline-border disabled:opacity-40">
          <Clock3 className="size-5" aria-hidden />
        </button>
      </header>

      {/* The game so far on your clock, each score a pin in the colour of the side that scored. */}
      <div className="relative mx-4 mt-3 h-4" aria-hidden data-sport-bar>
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
        {!atEnd && scoresOpen && <span className="absolute top-0 -ml-px h-[17px] w-[3px] rounded-sm bg-chyron" style={{ left: `${bar * 100}%` }} />}
      </div>

      {/* Where the game stands at your moment: the field, the diamond, the court or the rink (live-strip.tsx). */}
      {scoresOpen && !atEnd && <SpotStrip sides={sides} plays={seenPlays} lines={st.lines} people={game.people} onField={setField} />}


      {/* The split (60/40 until you drag the seam): the game on top, the chat below. Before you've chosen how you're watching, the
          choice alone. Its last line fades at the seam rather than being cut. */}
      <div
        data-sport-top
        style={clock ? { flex: `${split} 1 0` } : undefined}
        className={`relative mt-2 min-h-0 overflow-y-auto ${clock ? "pb-7 [mask-image:linear-gradient(#000_calc(100%-28px),transparent)]" : "flex-1 pb-3"}`}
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
          <p data-sport-held className="mx-4 mt-24 text-center text-[14px] text-muted-foreground">
            The game is held while you choose
          </p>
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
                startsAt={startedAt != null ? new Date(startedAt).toISOString() : null}
                stoppedAt={stoppedAt}
                text={text}
                onWatchFrom={(at) => {
                  setStoppedAt(null);
                  setClock(startAt(at, Date.now()));
                }}
              />
            )}
            {!atEnd && <YourGames league={league} event={event} sides={sides} on={started && clock.mode === "live"} held={clock.mode === "synced"} couchId={couch?.id ?? null} moment={m} beat={seenPlays.length} stamp={(at) => gameTimeAt(league, game.plays, at)} />}

            {/* The plays (Round 2m's feed): what changed the score as lines, newest first; every play one tap away. */}
            <section data-sport-feed className="mt-4">
              <div className="mx-4 flex items-baseline justify-between">
                <h2 className="text-[12.5px] font-bold uppercase tracking-[.08em] text-muted-foreground">{all ? "Every play" : "The scores"}</h2>
                {seenPlays.length > 0 && (
                  <button type="button" data-sport-all aria-pressed={all} onClick={() => setAll((x) => !x)} className="-my-2 h-11 px-1 text-[14px] font-semibold underline underline-offset-[3px]">
                    {all ? "Just the scores" : "Every play"}
                  </button>
                )}
              </div>
              {!started || !seenPlays.length ? (
                <p className="mx-4 mt-3 text-[14px] leading-snug text-muted-foreground">Nothing yet: the plays come in here as the game reaches you.</p>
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
                <p className="mx-4 mt-3 text-[14px] leading-snug text-muted-foreground">No score yet.{last?.text ? ` Latest: ${playWords(last.text)}` : ""}</p>
              )}
            </section>
          </>
        )}
      </div>

      {clock && !away && (
        <LiveChat
          sides={sides}
          split={split}
          onSplit={(v) => {
            setSplit(v);
            writeSplit(v);
          }}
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
          where={started ? here : null}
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
                <span className="type-caption text-[19px] leading-none">Tap at its first pitch</span>
                <small className="text-[13px] font-semibold opacity-80">{halfName(pitch.inning, pitch.half)}</small>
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
            <p className="text-[14px] text-muted-foreground">Pick the one coming up on your screen, then tap at its first pitch.</p>
            {[...halves]
              .reverse()
              .slice(0, 9)
              .map((h) => (
                <button key={`${h.inning}${h.half}`} type="button" data-sport-half={`${h.half}-${h.inning}`} onClick={() => p.onHalf(h.inning, h.half)} className="nd-press flex h-12 items-center rounded-[4px] bg-card px-3.5 text-[15px] font-semibold">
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
                  className={`h-11 min-w-12 rounded-[4px] px-3 text-[15px] font-bold disabled:opacity-35 ${shownPeriod === n ? "bg-plate text-plate-foreground" : "outline-1 -outline-offset-1 outline-border"}`}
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
                className="type-num h-12 w-28 rounded-[4px] bg-card px-3 text-center text-[22px] outline-1 -outline-offset-1 outline-border"
              />
              <button type="submit" data-sport-clock-set disabled={!/^\d{1,2}:\d{2}$/.test(text.trim())} className="h-12 flex-1 rounded-[4px] bg-plate text-[16px] font-bold text-plate-foreground disabled:opacity-50">
                I&rsquo;m here
              </button>
            </form>
            {why && (
              <p data-sport-sync-why className="text-[13px] text-muted-foreground">
                {why}
              </p>
            )}
          </>
        )}
        {skipAsk && behindNow ? (
          <div data-sport-live-ask className="mt-1 flex flex-wrap items-center gap-2">
            <span className="min-w-0 flex-[1_1_100%] text-[14px] leading-snug">
              <b>Skip to live?</b> <span className="text-muted-foreground">You&rsquo;ll see everything that&rsquo;s happened since your clock{p.hidden ? ", the score too" : ""}.</span>
            </span>
            <button type="button" data-sport-live-stay onClick={() => setSkipAsk(false)} className="nd-press ml-auto h-11 rounded-full bg-secondary px-4 text-[14px] font-bold">
              Stay
            </button>
            <button
              type="button"
              data-sport-live-go
              onClick={() => {
                setSkipAsk(false);
                p.onLive();
              }}
              className="nd-press h-11 rounded-full bg-foreground px-4 text-[14px] font-bold text-background"
            >
              Skip to live
            </button>
          </div>
        ) : (
        <div className="mt-1 flex gap-2">
          {p.onStart && (
            <button type="button" data-sport-from-start onClick={p.onStart} className="h-11 flex-1 rounded-[4px] text-[14px] font-bold outline-1 -outline-offset-1 outline-border">
              From the start
            </button>
          )}
          {p.onPause && (
            <button type="button" data-sport-pause onClick={p.onPause} className="h-11 flex-1 rounded-[4px] text-[14px] font-bold outline-1 -outline-offset-1 outline-border">
              {p.clock?.mode === "synced" && p.clock.running ? "Pause" : "Play"}
            </button>
          )}
          {p.clock?.mode !== "live" && (
            <button type="button" data-sport-live onClick={() => (behindNow ? setSkipAsk(true) : p.onLive())} className="h-11 flex-1 rounded-[4px] text-[14px] font-bold outline-1 -outline-offset-1 outline-border">
              Skip to live
            </button>
          )}
        </div>
        )}
        {p.hidden && p.clock?.mode !== "live" && !skipAsk && <p className="text-[12.5px] text-muted-foreground">Skip to live shows the score now, everywhere.</p>}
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
            className={`nd-press h-9 rounded-full px-3 text-[13px] font-semibold ${on ? "bg-foreground text-background" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge line-through"}`}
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
      className="flex h-11 items-center gap-1 self-start text-[13px] text-muted-foreground"
    >
      Swearing {shown ? "shown" : "hidden"} · <span className="font-semibold text-foreground underline underline-offset-[3px]">{shown ? "Hide it" : "Show it"}</span>
    </button>
  );
}

/** What paces Reddit's comments in: the pool, your moment, what's been said. */
type RedditPace = {
  pool: RedditComment[];
  /** Live (a comment waits 15 s for its votes; the no-thread link shows), or your own clock. */
  live: boolean;
  /** Your moment in the thread's time (ms) at the wall time `now`, given what's been read: a game's clock, or an episode's airtime
   *  plus where you are in it. Read in the pacer's own timer, never while drawing. */
  moment: (pool: RedditComment[], now: number) => number;
  scored: number;
  said: RedditComment[];
  onSay: (c: RedditComment) => void;
};

/**
 * Reddit's game thread a comment at a time (Round 2n; BACKLOG 277, the user's spec): every 6 to 10 s (a burst of up to three after a
 * score), chosen from those posted in the three minutes up to your moment: -3 and below dropped, upvoted preferred with a lean to
 * the newest. Live, a comment waits 15 s for its votes; behind, it arrives on its moment. Nothing past your moment ever comes.
 */
export function useRedditPacer(p: RedditPace) {
  const ref = useRef(p);
  useEffect(() => {
    ref.current = p;
  });
  const burst = useRef(0);
  const kick = useRef<() => void>(() => {});
  useEffect(() => {
    let t = 0;
    const tick = () => {
      const { pool, live, moment, said, onSay } = ref.current;
      const now = Date.now();
      const m = moment(pool, now);
      const cut = live ? m - 15_000 : m;
      const seen = new Set(said.map((c) => c.id));
      const lean = (c: RedditComment) => c.score + (c.at - m) / 30_000;
      const pick = pool.filter((c) => c.at <= cut && c.at >= m - 180_000 && c.score > -3 && !seen.has(c.id)).sort((a, b) => lean(b) - lean(a))[0];
      if (pick) onSay(pick);
      const wait = burst.current > 0 ? (burst.current--, 2500) : 6000 + Math.random() * 4000;
      t = window.setTimeout(tick, wait);
    };
    kick.current = () => {
      window.clearTimeout(t);
      tick();
    };
    t = window.setTimeout(tick, 1200);
    return () => window.clearTimeout(t);
  }, []);
  // A score reached: up to three comments, quicker.
  const scoredWas = useRef(p.scored);
  useEffect(() => {
    if (p.scored > scoredWas.current) {
      burst.current = 3;
      kick.current();
    }
    scoredWas.current = p.scored;
  }, [p.scored]);
}

/**
 * The line above the thumb (Round 2n; BACKLOG 277, the user's spec): Reddit's game thread a comment at a time, every 6 to 10 s (a burst
 * of up to three after a score), chosen from those posted in the three minutes up to your moment: -3 and below dropped, upvoted
 * preferred with a lean to the newest. Live, a comment waits 15 s for its votes; behind, it arrives on its moment. Your moment: your
 * own clock's, or live's (the newest thing known, the last play or the newest comment, never past now). Nothing
 * past it ever shows. A tap opens the room on Reddit's layer. No thread yet: a link to the subreddit's game threads, only to someone
 * live (it would spoil anyone behind).
 */
export function RedditLine(p: RedditPace & {
  threads: string[];
  subs: string[];
  onOpen: () => void;
  /** Drawn elsewhere for now (the show's couch line is newer): it keeps choosing, and shows nothing. */
  hidden?: boolean;
}) {
  useRedditPacer(p);
  const text = useRedditText();
  const c = p.said[p.said.length - 1];
  if (p.hidden) return null;
  if (!c) {
    if (p.threads.length || !p.live || !p.subs.length) return null;
    const sub = p.subs[0];
    return (
      <a
        data-reddit-open={sub}
        href={`https://www.reddit.com/r/${sub}/search/?q=${encodeURIComponent('title:"game thread"')}&restrict_sr=1&sort=new`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-11 items-center gap-2 text-[13px] font-semibold text-muted-foreground"
      >
        <ExternalLink className="size-4" aria-hidden />
        Open r/{sub}&rsquo;s game thread
      </a>
    );
  }
  return (
    <div data-reddit-line={c.id} data-reddit-at={c.at} className="flex min-h-[52px] items-center gap-2 rounded-[4px] bg-card pl-3">
      <button type="button" onClick={p.onOpen} aria-label={`r/${c.sub}: ${text(c.body)}. The room`} className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left">
        <span className="flex-none rounded-[3px] bg-[#ff4500] px-1.5 py-0.5 text-[11px] font-bold text-white">r/{c.sub}</span>
        <span className="line-clamp-2 min-w-0 text-[14px] leading-snug">{text(c.body)}</span>
      </button>
      <a href={c.url} target="_blank" rel="noopener noreferrer" aria-label="The comment on Reddit" className="grid size-11 flex-none place-items-center text-muted-foreground">
        <ExternalLink className="size-4" aria-hidden />
      </a>
    </div>
  );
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
      <span className="type-num pt-0.5 text-[13px] text-muted-foreground">{whenOf(league, p)}</span>
      <span className="flex min-w-0 items-start gap-2.5">
        {side && <TeamMark abbr={side.abbr} color={side.color} size="xs" />}
        <span className="min-w-0">
          <span title={p.text} className={`line-clamp-3 text-[15px] leading-snug ${scored ? "font-bold" : ""}`}>
            {playWords(p.text)}
          </span>
          {line && <small className="mt-0.5 block text-[13px] text-muted-foreground">{line}</small>}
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
 * `held`: you're behind live on your own clock, and the server's tables are live's, so each game's card holds its table and place
 * until you're through; a call's card holds what happened until you're past it, and a call made ahead of you waits.
 */
function YourGames({ league, event, sides, on, held, couchId, moment, beat, stamp }: { league: string; event: string; sides: Side[]; on: boolean; held: boolean; couchId: string | null; moment: number; beat: number; stamp: (at: number) => string | null }) {
  const mine = (useMySportsGames().data?.games ?? []).filter((g) => g.league === league && g.event === event);
  const seasons = [...new Set(mine.map((g) => g.seasonId))];
  // A game's card opens the game (its pick or your answer while it's open, then its table: BACKLOG 347); Back comes back here.
  const nav = useNav();
  const seasonOf = (leagueId: string) => mine.find((x) => x.leagueId === leagueId)?.seasonId ?? null;
  const reads = useSeasonsGames(seasons, on ? 30_000 : false);
  const leagues = new Set(mine.map((g) => g.leagueId));
  // Your games on it leave calls out (sports/mine.ts, BACKLOG 308): the calls come from the couch's, below.
  const games = reads.flatMap((r) => r.data?.games ?? []).filter((g) => leagues.has(g.leagueId));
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

  // Which card you're on (the dots), and keeping it in view when the order changes under it.
  const strip = useRef<HTMLElement>(null);
  const [onKey, setOnKey] = useState<string | null>(null);
  const order = cards.map((c) => c.key).join("|");
  const onScroll = () => {
    const el = strip.current;
    if (!el) return;
    const left = el.scrollLeft + el.offsetLeft + 16;
    let best: HTMLElement | null = null;
    for (const k of el.children as unknown as HTMLElement[]) if (!best || Math.abs(k.offsetLeft - left) < Math.abs(best.offsetLeft - left)) best = k;
    const key = best?.dataset.stripKey ?? null;
    if (key !== onKey) setOnKey(key);
  };
  // A call just made (yours, or one waiting on you: it closes at the next snap) comes to the front, where it lands; any other change
  // (a call closing and moving behind your games) keeps you on your card.
  const seen = useRef<Set<string> | null>(null);
  useLayoutEffect(() => {
    const el = strip.current;
    const now = new Set(callCards.map((c) => `c:${c.leagueId}`));
    const fresh = seen.current ? [...now].some((k) => !seen.current!.has(k)) : false;
    seen.current = now;
    if (!el) return;
    if (fresh) return void el.scrollTo({ left: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    const kid = onKey ? el.querySelector<HTMLElement>(`[data-strip-key="${CSS.escape(onKey)}"]`) : null;
    if (kid) el.scrollLeft = kid.offsetLeft - el.offsetLeft - 16;
    // Only when the order changes: a swipe sets onKey itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order]);

  if (!mine.length && !callCards.length) return null;
  if (!cards.length) return reads.length && reads.every((r) => r.data) ? null : <div aria-busy className="mx-4 mt-3 h-36 animate-pulse rounded-[12px] bg-card" />;
  const active = Math.max(0, cards.findIndex((c) => c.key === onKey));
  const width = cards.length > 1 ? "w-[calc(100%-28px)]" : "w-full";
  return (
    <>
    <section ref={strip} onScroll={onScroll} data-sport-cards aria-label="Your games and calls on this game" className="mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 [scrollbar-width:none]">
      {cards.map((card) => {
        if (card.call) {
          const c = card.call.call!;
          return (
            <div key={card.key} data-strip-key={card.key} data-strip-call={card.call.leagueId} className={`flex-none snap-start ${width}`}>
              <CallCard strip league={league} leagueId={card.call.leagueId} couchId={couchId} sides={sides} text={c.text} by={{ name: c.by, userId: c.byId, mine: !!me && c.byId === me }} when={stamp(c.at) ?? "Pre"} at={at} beat={beat} onState={report} />
            </div>
          );
        }
        const g = card.game!;
        const pick = sides.find((s) => s.id === pickOf(g.leagueId)) ?? null;
        const near = g.you ? g.table.filter((r) => Math.abs(r.place - g.you!.place) <= 1 || r.place === 1).slice(0, 4) : g.table.slice(0, 4);
        return (
          <article key={card.key} data-strip-key={card.key} data-sport-card={g.leagueId} className={`relative flex-none snap-start rounded-[12px] bg-card p-4 ${width}`}>
            {seasonOf(g.leagueId) && (
              <button type="button" data-sport-card-open aria-label={`Open ${g.name}`} onClick={() => nav.push(paths.gamePage(seasonOf(g.leagueId)!, g.leagueId))} className="absolute inset-0 rounded-[12px] focus-visible:outline-2 focus-visible:outline-foreground" />
            )}
            <div className="pointer-events-none relative flex items-baseline justify-between gap-3">
              <b className="type-caption min-w-0 truncate text-[19px]">{g.name}</b>
              <span className="flex flex-none items-center gap-1">
                {on && <small className="text-[12px] font-bold uppercase tracking-[.08em] text-live">Live</small>}
                {seasonOf(g.leagueId) && <ChevronRight className="size-4 self-center text-muted-foreground" aria-hidden />}
              </span>
            </div>
            {held ? (
              <p data-sport-card-held className="mt-1 text-[14px] leading-snug text-muted-foreground">
                {pick ? `Your call: ${pick.short}. ` : ""}Its table waits until the game&rsquo;s reached you.
              </p>
            ) : (
              g.you && (
                <p className="mt-1 text-[14px] text-muted-foreground">
                  <b className="text-foreground">{ordinalOf(g.you.place)}</b> of {g.players}
                  {pick ? ` · your call: ${pick.short}` : ""}
                </p>
              )
            )}
            <ol className={`mt-2.5 ${held ? "hidden" : ""}`}>
              {near.map((r) => (
                <li key={r.playerId} className={`flex items-center gap-2.5 py-1.5 text-[15px] ${r.you ? "font-bold" : ""}`}>
                  <span className="type-num w-6 text-muted-foreground">{r.rank}</span>
                  <Avatar id={r.userId ?? r.playerId} name={r.name} size={24} />
                  <span className="min-w-0 flex-1 truncate">{r.you ? "You" : r.name}</span>
                  <span className="type-num tabular-nums">{fmt(r.total)}</span>
                </li>
              ))}
            </ol>
          </article>
        );
      })}
    </section>
    {cards.length > 1 && (
      <div data-strip-dots={`${active + 1}/${cards.length}`} role="img" aria-label={`Card ${active + 1} of ${cards.length}`} className="mt-2 flex h-2 items-center justify-center gap-1.5">
        {cards.length <= 9 ? (
          cards.map((c, i) => <i key={c.key} aria-hidden className={`block h-1.5 rounded-full transition-[width,background-color] duration-200 motion-reduce:transition-none ${i === active ? "w-4 bg-foreground" : waiting.has(c.key) ? "w-1.5 bg-chyron-line" : "w-1.5 bg-edge"}`} />)
        ) : (
          <small className="type-num text-[12px] leading-none text-muted-foreground">
            {active + 1} of {cards.length}
          </small>
        )}
      </div>
    )}
    </>
  );
}

const ordinalOf = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

// Reddit's game threads shown or not, per game for the visit (the chat's filter; the couch's messages always show).
const redditOff = new Set<string>();
const offListeners = new Set<() => void>();
function useRedditOff(event: string): [boolean, () => void] {
  const off = useSyncExternalStore(
    (l) => {
      offListeners.add(l);
      return () => offListeners.delete(l);
    },
    () => redditOff.has(event),
    () => false
  );
  const toggle = () => {
    if (redditOff.has(event)) redditOff.delete(event);
    else redditOff.add(event);
    offListeners.forEach((l) => l());
  };
  return [off, toggle];
}

/** Where in the game you were when you said something (your own clock's moment), kept for the visit: yours show at it. */
const saidAtMoment = new Map<string, number>();

/** A switch row of the chat's filter. */
function FilterSwitch({ data, label, line, on, busy, onToggle }: { data: string; label: string; line: string; on: boolean; busy?: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} data-chat-switch={data} disabled={busy} onClick={onToggle} className="flex min-h-[52px] w-full items-center justify-between gap-3 border-b border-border text-left last:border-b-0">
      <span className="min-w-0">
        <b className="block text-[15px] font-semibold">{label}</b>
        <small className="block text-[12.5px] text-muted-foreground">{line}</small>
      </span>
      <span aria-hidden className={`relative h-[26px] w-11 flex-none rounded-full transition-colors ${on ? "bg-good" : "bg-edge"}`}>
        <i className={`absolute top-[3px] size-5 rounded-full transition-transform motion-reduce:transition-none ${on ? "translate-x-[21px] bg-white" : "translate-x-[3px] bg-muted-foreground"}`} />
      </span>
    </button>
  );
}

/** A Reddit comment's words, its GIFs drawn (Reddit writes them "![gif](giphy|ID)"; the user, 2026-11-29: the code showed as text)
 *  and its other embeds (emotes, pictures by Reddit's own ids) left out. `text` masks swearing as you've chosen. */
function RedditBody({ body, text }: { body: string; text: (t: string) => string }) {
  const parts = body.split(/(!\[[^\]]*\]\([^)]*\))/g);
  return (
    <>
      {parts.map((part, i) => {
        const embed = /^!\[[^\]]*\]\(([^)]*)\)$/.exec(part);
        if (!embed) return part ? <span key={i}>{text(part)}</span> : null;
        const giphy = /^giphy\|([A-Za-z0-9]+)/.exec(embed[1]);
        return giphy ? (
          // eslint-disable-next-line @next/next/no-img-element -- Giphy's own GIF, as the comment had it
          <img key={i} src={`https://i.giphy.com/media/${giphy[1]}/giphy.gif`} alt="GIF" loading="lazy" className="mt-1 block max-h-32 max-w-[70%] rounded-[6px]" />
        ) : null;
      })}
    </>
  );
}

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
/**
 * Dragging the seam between the game and the chat: the two panes follow the finger directly (no render a frame), and the share is
 * kept when it lifts. The game's pane is the seam's sibling ([data-sport-top]); reading the newest, the chat stays at the newest.
 */
function useSeamDrag(seam: React.RefObject<HTMLDivElement | null>, pane: React.RefObject<HTMLDivElement | null>, list: React.RefObject<HTMLOListElement | null>, onDone: (v: number) => void) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const el = seam.current;
    if (!el) return;
    let v: number | null = null;
    let pinned = false;
    const top = () => el.parentElement?.querySelector<HTMLElement>("[data-sport-top]") ?? null;
    const show = (x: number) => {
      const t = top();
      if (t) t.style.flex = `${x} 1 0`;
      if (pane.current) pane.current.style.flex = `${1 - x} 1 0`;
      if (pinned && list.current) list.current.scrollTop = list.current.scrollHeight;
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      const l = list.current;
      pinned = !!l && l.scrollHeight - l.scrollTop - l.clientHeight < 40;
      v = -1;
    };
    // The share of the space the two grow into (their padding aside), so the seam sits under the finger.
    const pad = (x: HTMLElement) => {
      const cs = getComputedStyle(x);
      return parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    };
    const move = (e: PointerEvent) => {
      if (v == null) return;
      const tEl = top();
      const cEl = pane.current;
      if (!tEl || !cEl) return;
      const t = tEl.getBoundingClientRect();
      const free = t.height + cEl.getBoundingClientRect().height - pad(tEl) - pad(cEl);
      if (free <= 0) return;
      v = clampSplit((e.clientY - t.top - pad(tEl)) / free);
      show(v);
    };
    const up = () => {
      if (v != null && v >= 0) done.current(v);
      v = null;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [seam, pane, list]);
}

function LiveChat(p: {
  league: string;
  event: string;
  eventAt: string | null;
  name: string;
  couchId: string | null;
  reddit: { threads: { sub: string }[]; subs: string[]; comments: RedditComment[] } | undefined;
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
  above?: React.ReactNode;
  /** The game's sides, for a call's card (step 5). */
  sides: Side[];
  /** The game's share of the screen above the chat, and a new share kept. */
  split: number;
  onSplit: (v: number) => void;
}) {
  const room = useLeagueRoom(p.league, p.couchId).data;
  // The calls on this game (step 5): each a card in the line; the night's tally from the ones you're in, once any has settled.
  const callIds = new Set((room?.messages ?? []).filter((m) => m.event === p.event && m.call).map((m) => m.call as string));
  const couchGames = useCouchGames(p.couchId, !!p.couchId && callIds.size > 0, { calls: true }).data?.games ?? [];
  const callsIn = couchGames.filter((g) => callIds.has(g.leagueId) && g.you?.playing && g.seasonId).map((g) => ({ seasonId: g.seasonId as string, leagueId: g.leagueId }));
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
  const callReads = useGamesQuestions(callsIn, 20_000);
  const tally = tallyOf(callReads.map((r) => r.data?.questions[0] ?? null), p.live || !Number.isFinite(p.moment) ? null : p.moment);
  const act = useRoomActions(p.league, p.couchId);
  const text = useRedditText();
  const profile = useProfile().data;
  const afterProfile = useAfterProfile();
  const [swearBusy, setSwearBusy] = useState(false);
  const [hiddenSides, toggleSide] = useRedditSides(p.event);
  const [off, toggleOff] = useRedditOff(p.event);
  const [said, setSaid] = useState<RedditComment[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<"filter" | null>(null);
  const subs = [...new Set((p.reddit?.threads ?? []).map((t) => t.sub))];
  const pool = !p.reddit || off || p.paused ? [] : p.reddit.comments.filter((c) => !hiddenSides.includes(c.sub));
  useRedditPacer({ pool, live: p.live, moment: p.momentAt, scored: p.scored, said, onSay: (c) => setSaid((x) => [...x, c].slice(-120)) });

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
  const list = useRef<HTMLOListElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const seam = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const keep = (v: number) => p.onSplit(Math.round(clampSplit(v) * 100) / 100);
  useSeamDrag(seam, pane, list, keep);
  const [leftAt, setLeftAt] = useState(0);
  const count = items.length;
  const missed = atBottom ? 0 : count - leftAt;
  useEffect(() => {
    const el = list.current;
    if (el && atBottom) el.scrollTop = el.scrollHeight;
  }, [count, atBottom]);
  const down = () => {
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setAtBottom(true);
  };

  const send = async () => {
    const t = draft.trim();
    if (!t || busy || !p.couchId) return;
    setBusy(true);
    try {
      const line = await act.post(t, undefined, { event: p.event, eventAt: p.eventAt, eventName: p.name, moment: !p.live && Number.isFinite(p.moment) ? Math.round(p.moment) : null });
      if (!p.live && Number.isFinite(p.moment)) saidAtMoment.set(line.id, p.moment);
      setDraft("");
      setAtBottom(true);
    } catch (e) {
      // Kept in the box to send again, and said (it failed without a word: round 19).
      const msg = (e as Error).message;
      toast.quiet(/fetch|network|failed/i.test(msg) || !msg ? "Didn't send. Try again." : msg);
    } finally {
      setBusy(false);
    }
  };
  const filtered = off || hiddenSides.length > 0;
  const shownSwearing = profile?.redditSwearing === true;

  return (
    <>
      {/* The seam between the game and the talk: a handle to drag, up for more chat, down for more game. A 24px band over a 1px
          line (it takes no height of its own); arrow keys move it, a double tap puts it back to 60/40. */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Drag to resize the game and the chat"
        aria-valuemin={20}
        aria-valuemax={80}
        aria-valuenow={Math.round(p.split * 100)}
        tabIndex={0}
        ref={seam}
        data-live-split={Math.round(p.split * 100)}
        onDoubleClick={() => keep(SPLIT_DEFAULT)}
        onKeyDown={(e) => {
          const step = e.key === "ArrowUp" ? -0.05 : e.key === "ArrowDown" ? 0.05 : null;
          if (step != null) {
            e.preventDefault();
            keep(p.split + step);
          } else if (e.key === "Home" || e.key === "End") {
            e.preventDefault();
            keep(e.key === "Home" ? 0.2 : 0.8);
          }
        }}
        className="group relative z-[5] -my-3 flex h-[25px] flex-none cursor-row-resize touch-none select-none items-center justify-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
      >
        <span aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-border" />
        <span aria-hidden className="relative h-[5px] w-10 rounded-full bg-edge transition-colors group-active:bg-muted-foreground" />
      </div>
      <div ref={pane} style={{ flex: `${1 - p.split} 1 0` }} className="relative flex min-h-0 flex-col">
        <ol
          ref={list}
          data-sport-chat
          aria-label="Chat"
          aria-live="polite"
          onScroll={(e) => {
            const el = e.currentTarget;
            const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
            if (bottom === atBottom) return;
            setAtBottom(bottom);
            if (!bottom) setLeftAt(count);
          }}
          className={`flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 pb-2 pt-3 [mask-image:linear-gradient(transparent,#000_24px)] ${p.paused ? "invisible" : ""}`}
        >
          {/* Short of a full pane, the newest still sit just above the input. */}
          <li aria-hidden className="mt-auto" />
          {!items.length && (
            <li data-sport-chat-empty className="px-1 pb-1 text-[14px] leading-snug text-muted-foreground">
              {p.couchId ? "Your couch's messages and Reddit's game threads show here as the game reaches you." : "Reddit's game threads show here as the game reaches you."}
              {p.live && !subs.length && p.reddit?.subs[0] && !off && (
                <a
                  data-reddit-open={p.reddit.subs[0]}
                  href={`https://www.reddit.com/r/${p.reddit.subs[0]}/search/?q=${encodeURIComponent('title:"game thread"')}&restrict_sr=1&sort=new`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 flex h-11 items-center gap-2 font-semibold text-foreground"
                >
                  <ExternalLink className="size-4" aria-hidden />
                  Open r/{p.reddit.subs[0]}&rsquo;s game thread
                </a>
              )}
            </li>
          )}
          {items.map((it) => {
            const when = p.stamp(it.at) ?? "Pre";
            if (it.kind === "reddit") {
              return (
                <li key={`r:${it.id}`} data-chat-reddit={it.c.sub} data-reddit-at={it.c.at} className={`grid grid-cols-[50px_1fr] gap-2 ${it.fresh ? "motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]" : ""}`}>
                  <span data-reddit-stamp className="type-num pt-[3px] text-[12px] text-muted-foreground">{when}</span>
                  <span className="min-w-0 text-[14.5px] leading-[1.35]">
                    <a href={it.c.url} target="_blank" rel="noopener noreferrer" aria-label={`r/${it.c.sub}, on Reddit`} className="mr-1.5 inline-block rounded-[3px] bg-[#ff4500] px-1.5 py-px align-[1px] text-[10.5px] font-extrabold text-white">
                      r/{it.c.sub}
                    </a>
                    <RedditBody body={it.c.body} text={text} />
                  </span>
                </li>
              );
            }
            // A call (step 5): its card, at the game's time it was made.
            if (it.call) {
              return (
                <li key={`c:${it.id}`} data-chat-call className={`grid grid-cols-[50px_1fr] gap-2 ${it.fresh ? "motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]" : ""}`}>
                  <span className="type-num pt-[3px] text-[12px] text-muted-foreground">{when}</span>
                  <CallCard league={p.league} leagueId={it.call} couchId={p.couchId} sides={p.sides} text={it.text} by={{ name: it.name, userId: it.userId, mine: it.mine }} when={when} at={p.live || !Number.isFinite(p.moment) ? null : Math.round(p.moment)} line={{ onShow: showCall, inStrip: stripCalls.has(it.call) }} />
                </li>
              );
            }
            if (it.mine) {
              return (
                <li key={`c:${it.id}`} data-chat-couch data-chat-mine className={`flex flex-col items-end gap-0.5 ${it.fresh ? "motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]" : ""}`}>
                  <span className="max-w-[78%] rounded-[10px_10px_2px_10px] bg-card px-2.5 py-1.5 text-[14.5px] leading-[1.35]">{it.text}</span>
                  <small className="text-[11.5px] text-muted-foreground">You · {when}</small>
                </li>
              );
            }
            return (
              <li key={`c:${it.id}`} data-chat-couch className={`grid grid-cols-[50px_1fr] gap-2 ${it.fresh ? "motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]" : ""}`}>
                <span className="type-num pt-[3px] text-[12px] text-muted-foreground">{when}</span>
                {/* The couch's own, on a plate: a face and a name, so it never reads as Reddit's. */}
                <span className="min-w-0 rounded-[8px] bg-chyron/[.09] px-2.5 py-1.5 outline-1 -outline-offset-1 outline-chyron/30">
                  <span className="flex items-center gap-1.5 text-[12.5px] font-bold">
                    <Avatar id={it.userId ?? it.id} name={it.name} size={20} />
                    {it.name}
                  </span>
                  <span className="mt-0.5 block text-[14.5px] leading-[1.35]">{it.text}</span>
                </span>
              </li>
            );
          })}
        </ol>
        {missed > 0 && (
          <button type="button" data-chat-new onClick={down} className="nd-press absolute bottom-2 left-1/2 h-9 -translate-x-1/2 rounded-full bg-plate px-3.5 text-[13px] font-bold text-plate-foreground shadow-lg">
            New messages
          </button>
        )}
      </div>

      {p.above}
      <CallTally rows={tally} />

      {/* A tap outside a panel closes it. */}
      {panel && <button type="button" aria-label="Close" onClick={() => setPanel(null)} className="absolute inset-0 z-10 cursor-default" />}
      {panel === "filter" && (
        <div data-chat-filter-panel role="dialog" aria-label="What shows in the chat" className="absolute inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+72px)] z-20 rounded-[12px] bg-card px-3 pb-1 pt-1 shadow-[0_18px_40px_rgba(0,0,0,.55)] outline-1 -outline-offset-1 outline-border motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]">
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
          <FilterSwitch data="reddit" label="Reddit's game threads" line="The couch's messages always show" on={!off} onToggle={toggleOff} />
          {!off && subs.length > 1 && (
            <div className="flex min-h-[52px] items-center justify-between gap-3">
              <b className="text-[15px] font-semibold">Whose threads</b>
              <SideSwitch subs={subs} hidden={hiddenSides} onToggle={(s) => toggleSide(s, subs)} />
            </div>
          )}
        </div>
      )}

      {/* The input: the filter, what you say, the game's live calls (not yet), send. */}
      <form
        data-toast-floor
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="relative z-20 grid flex-none grid-cols-[44px_1fr_44px_44px] items-center gap-2 border-t border-border bg-background px-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2"
      >
        <button type="button" data-chat-filter aria-label="What shows in the chat" aria-expanded={panel === "filter"} onClick={() => setPanel((x) => (x === "filter" ? null : "filter"))} className={`relative grid size-11 place-items-center rounded-[10px] ${panel === "filter" ? "bg-foreground text-background" : "bg-card"}`}>
          <SlidersHorizontal className="size-5" aria-hidden />
          {filtered && <i data-chat-filtered aria-label="Something's filtered" className="absolute right-[7px] top-[7px] size-2 rounded-full bg-chyron shadow-[0_0_0_2px_var(--card)]" />}
        </button>
        <input
          data-sport-chat-input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={!p.couchId}
          placeholder={!p.couchId ? "Chat's for a couch's games" : p.where ? `Chat at ${p.where}…` : "Chat about the game…"}
          maxLength={500}
          aria-label="Chat"
          className="h-11 min-w-0 rounded-full bg-card px-4 text-[16px] outline-none placeholder:text-muted-foreground focus:outline-1 focus:outline-foreground disabled:opacity-60"
        />
        {/* Make a game at your moment (docs/PLAN-make-a-game.md step 4: the live view's door; its calls come with step 5). */}
        <button type="button" data-live-calls data-make-door={p.event} aria-label="Make a game on this" onClick={() => (setPanel(null), openMakeGame({ league: p.league, event: p.event }))} className="nd-press grid size-11 place-items-center rounded-full bg-card text-foreground">
          <Gamepad2 className="size-[22px]" aria-hidden />
        </button>
        <button type="submit" data-sport-chat-send aria-label="Send" disabled={!draft.trim() || busy || !p.couchId} className="grid size-11 place-items-center rounded-full bg-plate text-plate-foreground disabled:bg-card disabled:text-muted-foreground">
          <Send className="size-5" aria-hidden />
        </button>
      </form>
    </>
  );
}
