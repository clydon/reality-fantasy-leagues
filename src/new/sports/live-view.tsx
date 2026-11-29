"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { Clock3, ExternalLink, MessageCircle, Send, X } from "lucide-react";
import { behind, live, momentAtClock, momentAtHalf, momentOf, pause, playMoment, resume, setTo, startAt, type GameClock } from "@/lib/sports/clock";
import { sportOf } from "@/lib/sports";
import { LiveGame } from "@/lib/sports/live";
import { TeamSport, type GameState, type Play } from "@/lib/sports/sport";
import { profileApi, redditWindow, useAfterProfile, useProfile, useCurrentCouch, useEpisodeGames, useHome, useLeagueRoom, useMySportsGames, useRedditGame, useRoomActions, useSeasonsGames, useSetRecording, useSportsRecordings, useTeamSchedule } from "../data";
import type { RedditComment } from "@/lib/server/reddit";
import { Layer } from "../ui/live-layer";
import { Avatar } from "../ui/bars";
import { usePushedPage } from "../ui/page";
import { Sheet } from "../ui/sheet";
import { TeamMark } from "./parts";
import { periodOf } from "./scorebug";
import { showScore, useHideSports, useShownScores } from "./scores";

// A sport's live view (docs/PLAN-live-view.md slice 1; the design: Round 2m, .impeccable/mocks/casual-r2g/sports.part.js, decisions.md
// 2026-11-28 "Sports during a live game"): the same live view as a show's, with the game as its clock. Across the top the score and
// where the game is; under it the game so far, each score a pin; your games on this game as cards you swipe (each one's table,
// scored live by the server: sports/live-lines.ts); the plays, newest first, the scores as lines; React at the thumb, the couch's
// room for this game as a sheet over the view, so the game stays in sight. Results arrive by themselves: nothing to score.
// Watching later and syncing (slice 2): a game hidden from you runs on your own clock, chosen first (from the start, catch me up
// then live, or set where you are); syncing matches your screen, never the score. The game's own calls (A15) wait for their plan.

const noop = () => () => {};

/** Opening a game's live view from anywhere (over the page you're on; Back closes it). */
export function useOpenSportLive() {
  const page = usePushedPage("live", ["league", "event"]);
  return (league: string, event: string) => page.showWith({ league, event });
}

/** The live view, over any page while `?page=live&league=&event=` (mounted once, in the app's frame beside SportsSheets). */
export function SportLivePage() {
  const page = usePushedPage("live", ["league", "event"]);
  const params = useSearchParams();
  const league = params.get("league");
  const event = params.get("event");
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  if (!mounted || !page.open || !league || !event) return null;
  return createPortal(<SportLive key={`${league}:${event}`} league={league} event={event} onClose={page.close} />, document.body);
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
function useLiveGame(league: string, event: string): LiveGame | null {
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

/** A side as the top and the feed draw it: its name, code and colour (the colours from its schedule: a summary has none). */
type Side = { id: string; name: string; short: string; abbr: string | null; color: string | null; home: boolean };

function useSides(league: string, game: LiveGame | null): Side[] {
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

/** The plays that changed the score, each with the side that scored. */
function scoringOf(plays: Play[], sides: string[]): { play: Play; by: string | null }[] {
  const out: { play: Play; by: string | null }[] = [];
  let was: Record<string, number> = {};
  for (const p of plays) {
    if (p.final) continue;
    const up = sides.find((s) => (p.score[s] ?? 0) > (was[s] ?? 0));
    if (up) out.push({ play: p, by: up });
    if (Object.keys(p.score).length) was = p.score;
  }
  return out;
}

/** The game's time at a moment: the last play's at or before it ("Q2 3:12"), null before the first. */
function gameTimeAt(league: string, plays: Play[], at: number): string | null {
  let best: Play | null = null;
  let bestAt = -Infinity;
  for (const p of plays) {
    if (p.final) continue;
    const m = playMoment(p);
    if (m != null && m <= at && m >= bestAt) {
      best = p;
      bestAt = m;
    }
  }
  return best ? whenOf(league, best) : null;
}

/** Where a play happened, as a scorebug says it: "Q2 4:52", "Top 3rd". */
function whenOf(league: string, p: Play): string {
  if (p.half) return `${p.half === "top" ? "Top" : "Bot"} ${p.period}`;
  const { short } = periodOf(league, p.period, false, null);
  return [short, p.clock].filter(Boolean).join(" ");
}

/** Someone's own clock on a game, kept on this phone for the game (a convenience: the start sheet asks again without it). */
const clockKey = (league: string, event: string) => `gys-sport-clock:${league}:${event}`;
function readClock(key: string): GameClock | null {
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

/** Whether a period's clock runs down (football, basketball) or up, from its own plays. */
function countsDown(plays: Play[], period: number): boolean {
  const secs = plays
    .filter((p) => p.period === period && /^\d+:\d+/.test(p.clock ?? ""))
    .map((p) => {
      const [m, x] = (p.clock as string).split(":").map(Number);
      return m * 60 + x;
    });
  return secs.length < 2 || secs[0] >= secs[secs.length - 1];
}

const halfName = (inning: number, half: "top" | "bottom") => `${half === "top" ? "Top" : "Bottom"} ${ordinalOf(inning)}`;

// Reddit's thread waits until you've said where you are (the user, 2026-11-29: spoiled by it while setting the clock on a stream
// behind live): live, from the start, a clock or a half-inning set, or its own Show it ("I'm caught up"). Per game, for the visit.
const redditOkFor = new Set<string>();

function SportLive({ league, event, onClose }: { league: string; event: string; onClose: () => void }) {
  const game = useLiveGame(league, event);
  const sides = useSides(league, game);
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  const [room, setRoom] = useState(false);
  const [all, setAll] = useState(false);
  const [sync, setSync] = useState(false);
  const [redditOk, setRedditOkState] = useState(() => redditOkFor.has(event));
  const okReddit = () => {
    redditOkFor.add(event);
    setRedditOkState(true);
  };
  // Watching it later (decisions.md 2026-11-28): a game whose score is hidden from you (watching it as if live, or Sports scores
  // hidden) runs on your own clock, chosen first; anyone else is live, and can set their clock if their stream is behind.
  const recordings = useSportsRecordings().data?.recordings;
  const recording = !!recordings?.some((r) => r.game === event);
  const setRecording = useSetRecording();
  const hideAll = useHideSports();
  const shownSet = useShownScores();
  const hidden = recording || (hideAll && !shownSet.has(event));
  const key = clockKey(league, event);
  const [kept, setKept] = useState<GameClock | null>(() => readClock(key));
  const clock: GameClock | null = kept ?? (hidden ? null : live());
  // Nothing ticks but your own clock while it runs (the game's own clock stops and starts; a play arrives at its broadcast gap).
  const [now, setNow] = useState(() => Date.now());
  const setClock = (c: GameClock | null) => {
    // The clock and the time it's read at move together: a clock set at a newer time than the last tick would read as earlier.
    setNow(Date.now());
    setKept(c);
    writeClock(key, c);
  };
  const running = clock?.mode === "synced" && clock.running;
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [running]);
  // Baseball: the half-inning you're waiting on, its first pitch a tap at the thumb.
  const [waitHalf, setWaitHalf] = useState<{ inning: number; half: "top" | "bottom" } | null>(null);
  // Reddit's game threads (slices 3-4): the teams' subreddits' threads, and what the line has said so far (the room lists it).
  // Behind live, the kept copy around your moment (whole minutes); live, the newest.
  const win = clock?.mode === "synced" ? redditWindow(momentOf(clock, now)) : null;
  const reddit = useRedditGame(league, sides.map((x) => x.abbr ?? "").filter(Boolean), sides.map((x) => x.short), game?.startsAt ? new Date(game.startsAt).toISOString() : null, !!game, win).data;
  const [said, setSaid] = useState<RedditComment[]>([]);
  // Whose threads you're reading (the room's side switches): the line and the room leave a hidden side out.
  const [hiddenSides, toggleSide] = useRedditSides(event);
  const threadSubs = [...new Set((reddit?.threads ?? []).map((t) => t.sub))];
  const sidePool = (reddit?.comments ?? []).filter((c) => !hiddenSides.includes(c.sub));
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
  const where = !clock
    ? "Your clock"
    : atEnd
      ? "Final"
      : !started
        ? game.startsAt
          ? `Starts ${new Date(game.startsAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`
          : "Starts soon"
        : sit?.half
          ? "Halftime"
          : last
            ? whenOf(league, last)
            : "Starting";
  const reg = game.sport.periods.regulation;
  const sportId = league.split("/")[0];
  const baseball = sportId === "baseball";
  const scores = scoringOf(seenPlays, sides.map((s) => s.id));
  const bar = last && !atEnd ? progressOf(sportId, reg, game.plays, last) : atEnd ? 1 : 0;
  const side = (id: string | null) => sides.find((s) => s.id === id) ?? null;
  const name = sides.length === 2 ? `${sides[0].short} at ${sides[1].short}` : "This game";
  const lead = (score: Record<string, number>) => {
    const [a, b] = sides;
    if (!a || !b) return "";
    const [x, y] = [score[a.id] ?? 0, score[b.id] ?? 0];
    return x === y ? `${x}-${y}, level` : x > y ? `${a.short} ${x}-${y}` : `${b.short} ${y}-${x}`;
  };
  const shown = all ? [...seenPlays].filter((p) => !p.final && p.text).reverse().slice(0, 80) : null;
  const scoresOpen = !!clock && started;
  const stateWord = !clock
    ? "Not started"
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
  // Watched to the end on your own clock: its score is yours now everywhere.
  const watched = () => {
    showScore(event, league);
    if (recording) void setRecording(event, league, false);
    setClock(null);
  };
  const goLive = () => {
    if (hidden) {
      showScore(event, league);
      if (recording) void setRecording(event, league, false);
    }
    setWaitHalf(null);
    setClock(live());
    setSync(false);
    okReddit();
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
      <header data-sport-live-top className="grid grid-cols-[44px_1fr_auto_44px] items-center gap-2 px-4 pt-2.5">
        <button type="button" aria-label="Close" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-card">
          <X className="size-5" aria-hidden />
        </button>
        <div className="flex min-w-0 items-center gap-1.5" aria-label={sides.length === 2 && scoresOpen ? `${sides[0].short} ${st.score[sides[0].id] ?? 0}, ${sides[1].short} ${st.score[sides[1].id] ?? 0}` : name}>
          {sides.map((s, i) => {
            const mine = st.score[s.id] ?? 0;
            const theirs = st.score[sides[1 - i]?.id ?? ""] ?? 0;
            const mark = <TeamMark abbr={s.abbr} color={s.color} size="sm" team={`team:${league}:${s.id}`} />;
            const num = (
              <b data-sport-score={s.abbr ?? s.id} className={`type-num w-8 text-center text-[30px] leading-none tabular-nums ${mine >= theirs && scoresOpen ? "" : "text-muted-foreground"}`}>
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
            {clock?.mode === "live" && !atEnd && started && <i className="size-2 flex-none rounded-full bg-live" aria-hidden />}
            {clock?.mode === "synced" && <i className={`size-2 flex-none rounded-full ${clock.running ? "bg-good" : "bg-muted-foreground"}`} aria-hidden />}
            {stateWord}
            {sit?.down && !atEnd ? ` · ${sit.down}` : ""}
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
        {scores.map(({ play, by }) => (
          <span
            key={play.id}
            data-pin={side(by)?.abbr ?? ""}
            className="absolute top-[3.5px] -ml-[5px] size-2.5 rounded-full shadow-[0_0_0_1.5px_rgba(255,255,255,.75)]"
            style={{ left: `${progressOf(sportId, reg, game.plays, play) * 100}%`, background: side(by)?.color ? `#${side(by)!.color}` : "var(--foreground)" }}
          />
        ))}
        {!atEnd && scoresOpen && <span className="absolute top-0 -ml-px h-[17px] w-[3px] rounded-sm bg-chyron" style={{ left: `${bar * 100}%` }} />}
      </div>

      {/* Behind live: what's still to reach you, and the way back to live. */}
      {clock?.mode === "synced" && left > 0 && (
        <div data-sport-waiting={left} className="mx-4 mt-2 flex min-h-11 items-center gap-2 text-[13px] text-muted-foreground">
          <span className="min-w-0 flex-1">
            <b className="text-foreground">
              {left} {left === 1 ? "play waits" : "plays wait"} for you
            </b>
            {" · they arrive as your stream reaches them"}
          </span>
          <button type="button" data-sport-skip onClick={goLive} className="-my-1 h-9 flex-none rounded-[3px] px-2.5 text-[13px] font-bold outline-1 -outline-offset-1 outline-border">
            Skip to live
          </button>
        </div>
      )}

      <div className="relative mt-2 min-h-0 flex-1 overflow-y-auto pb-28">
        {!clock ? (
          // Watching it later (Round 2m v2, "An hour late, the game on"): three ways in, nothing of the game shown until you pick.
          <section data-sport-start className="mx-4 mt-4 flex flex-col gap-2.5">
            <h2 className="type-caption text-[26px] leading-none">How are you watching?</h2>
            <p className="text-[14px] leading-snug text-muted-foreground">Nothing about the game shows until you choose.</p>
            {firstMoment != null && (
              <StartChoice data="start" title="From the start" line="Your own clock: the plays and the score wait for your stream" onClick={() => (setClock(startAt(firstMoment, Date.now())), okReddit())} />
            )}
            <StartChoice data="catch-up" title="Catch me up, then live" line="The scores so far, then the game as it happens" onClick={goLive} />
            <StartChoice data="where" title="Set where you are" line={baseball ? "Pick the half-inning on your screen, tap at its first pitch" : "Type the period and the clock on your screen"} onClick={() => setSync(true)} />
          </section>
        ) : (
          <>
            {atEnd && (
              <section data-sport-end className="mx-4 mt-3 rounded-[12px] bg-card p-4">
                <p className="text-[12.5px] font-bold uppercase tracking-[.08em] text-muted-foreground">Final</p>
                <b className="type-caption mt-1 block text-[26px] leading-none">{lead(st.score) || name}</b>
                {clock.mode === "synced" && (
                  <button type="button" data-sport-watched onClick={watched} className="nd-press mt-3 h-12 w-full rounded-[4px] bg-plate text-[16px] font-bold text-plate-foreground">
                    I&rsquo;ve watched it
                  </button>
                )}
                <p className="mt-2 text-[13px] leading-snug text-muted-foreground">Sports results are final as they happen. Stat corrections, if any, come in a day or two.</p>
              </section>
            )}
            <YourGames league={league} event={event} sides={sides} on={started && !atEnd && clock.mode === "live"} held={clock.mode === "synced" && !atEnd} />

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

      {/* The thumb: a half-inning's first pitch when you're waiting on one (baseball), else React, the couch's room for this game. */}
      <div data-toast-floor className="absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-gradient-to-t from-[#0b0a10] via-[#0b0a10] to-transparent px-4 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] pt-6">
        {pitch && (
          <button
            type="button"
            data-sport-first-pitch={waitHalf ? "waiting" : "next"}
            onClick={() => {
              const at = momentAtHalf(game.plays, pitch.inning, pitch.half);
              if (at == null) return;
              setWaitHalf(null);
              setClock(startAt(at, Date.now()));
            }}
            className="nd-press flex h-14 w-full flex-col items-center justify-center rounded-[4px] bg-chyron text-chyron-foreground"
          >
            <span className="type-caption text-[19px] leading-none">Tap at its first pitch</span>
            <small className="text-[13px] font-semibold opacity-80">{halfName(pitch.inning, pitch.half)}</small>
          </button>
        )}
        {/* Covered until you've said where you are; gone while you're saying it (the sync sheet). */}
        {clock && reddit && !sync && !redditOk && (reddit.threads.length > 0 || reddit.comments.length > 0) && (
          <button
            type="button"
            data-reddit-cover
            onClick={okReddit}
            className="nd-press flex min-h-11 w-full items-center gap-2 rounded-[4px] bg-card px-3 text-left text-[13.5px]"
          >
            <span className="flex-none rounded-[3px] bg-[#ff4500] px-1.5 py-0.5 text-[11px] font-bold text-white">Reddit</span>
            <span className="min-w-0 flex-1 text-muted-foreground">Its thread can be ahead of your screen</span>
            <span className="flex-none font-semibold underline underline-offset-[3px]">I&rsquo;m caught up</span>
          </button>
        )}
        {clock && reddit && !sync && redditOk && (
          <RedditLine
            pool={sidePool}
            threads={reddit.threads.map((t) => t.sub)}
            subs={reddit.subs}
            live={clock.mode === "live"}
            moment={(pool, wall) => {
              if (clock.mode !== "live") return momentOf(clock, wall);
              // Live: the newest thing known (the last play, the newest comment), never past now: a replayed game's are older than now.
              const lastAt = last ? playMoment(last) : null;
              const newest = Math.max(lastAt ?? -Infinity, ...pool.map((x) => x.at));
              return Math.min(wall, Number.isFinite(newest) ? newest : wall);
            }}
            scored={scores.length}
            said={said}
            onSay={(c) => setSaid((x) => [...x, c].slice(-80))}
            onOpen={() => setRoom(true)}
          />
        )}
        <button
          type="button"
          data-sport-react
          disabled={!couch || !clock}
          onClick={() => setRoom(true)}
          className="nd-press flex h-14 w-full items-center justify-center gap-2.5 rounded-[4px] bg-plate text-[17px] font-bold text-plate-foreground disabled:opacity-50"
        >
          <MessageCircle className="size-5" aria-hidden />
          <span className="type-caption text-[19px]">React</span>
          <small className="text-[13px] font-semibold opacity-70">{couch ? "the couch's room" : "on a couch"}</small>
        </button>
      </div>
      {(couch || said.length > 0) && (
        <RoomSheet open={room} onOpenChange={setRoom} league={league} couchId={couch?.id ?? null} event={event} eventAt={game.startsAt ? new Date(game.startsAt).toISOString() : null} name={name} reddit={said.filter((c) => !hiddenSides.includes(c.sub))} stamp={(at) => gameTimeAt(league, game.plays, at)} sides={{ subs: threadSubs, hidden: hiddenSides, toggle: (s) => toggleSide(s, threadSubs) }} />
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
                okReddit();
              }
            : null
        }
        onAt={(at) => {
          setWaitHalf(null);
          setClock(setTo(clock ?? live(), Date.now(), at));
          setSync(false);
          okReddit();
        }}
        onHalf={(inning, half) => {
          const at = momentAtHalf(game.plays, inning, half);
          if (at == null) return;
          // Held just before its first pitch, until you tap at it.
          setClock({ mode: "synced", at: at - 1000, wall: Date.now(), running: false });
          setWaitHalf({ inning, half });
          setSync(false);
          okReddit();
        }}
        onPause={clock?.mode === "synced" ? () => setClock(clock.running ? pause(clock, Date.now()) : resume(clock, Date.now())) : null}
      />
    </Layer>
  );
}

function StartChoice({ data, title, line, onClick }: { data: string; title: string; line: string; onClick: () => void }) {
  return (
    <button type="button" data-sport-way={data} onClick={onClick} className="nd-press flex min-h-[68px] w-full flex-col items-start justify-center rounded-[8px] bg-card px-4 py-3 text-left">
      <b className="text-[16px] font-bold">{title}</b>
      <small className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{line}</small>
    </button>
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
  const shownPeriod = period ?? periods[periods.length - 1] ?? 1;
  const halves: { inning: number; half: "top" | "bottom" }[] = [];
  for (const x of plays) if (x.half && !halves.some((h) => h.inning === x.period && h.half === x.half)) halves.push({ inning: x.period, half: x.half });
  const set = () => {
    const at = momentAtClock(p.game.plays, shownPeriod, text.trim(), countsDown(p.game.plays, shownPeriod));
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
            <button type="button" data-sport-live onClick={p.onLive} className="h-11 flex-1 rounded-[4px] text-[14px] font-bold outline-1 -outline-offset-1 outline-border">
              Skip to live
            </button>
          )}
        </div>
        {p.hidden && p.clock?.mode !== "live" && <p className="text-[12.5px] text-muted-foreground">Skip to live shows the score now, everywhere.</p>}
      </div>
    </Sheet>
  );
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

/**
 * The line above the thumb (Round 2n; BACKLOG 277, the user's spec): Reddit's game thread a comment at a time, every 6 to 10 s (a burst
 * of up to three after a score), chosen from those posted in the three minutes up to your moment: -3 and below dropped, upvoted
 * preferred with a lean to the newest. Live, a comment waits 15 s for its votes; behind, it arrives on its moment. Your moment: your
 * own clock's, or live's (the newest thing known, the last play or the newest comment, never past now). Nothing
 * past it ever shows. A tap opens the room on Reddit's layer. No thread yet: a link to the subreddit's game threads, only to someone
 * live (it would spoil anyone behind).
 */
export function RedditLine(p: {
  pool: RedditComment[];
  threads: string[];
  subs: string[];
  /** Live (a comment waits 15 s for its votes; the no-thread link shows), or your own clock. */
  live: boolean;
  /** Your moment in the thread's time (ms) at the wall time `now`, given what's been read: a game's clock, or an episode's airtime
   *  plus where you are in it. Read in the line's own timer, never while drawing. */
  moment: (pool: RedditComment[], now: number) => number;
  scored: number;
  said: RedditComment[];
  onSay: (c: RedditComment) => void;
  onOpen: () => void;
  /** Drawn elsewhere for now (the show's couch line is newer): it keeps choosing, and shows nothing. */
  hidden?: boolean;
}) {
  const ref = useRef(p);
  useEffect(() => {
    ref.current = p;
  });
  const burst = useRef(0);
  const kick = useRef<() => void>(() => {});
  const text = useRedditText();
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
 * Your games on this game (Round 2m's cards): each a card you swipe, with your place and the table around you, scored live by the
 * server (live-lines.ts) and asked again every 30 s while the game's on. A one-game call says which side you took. `held`: you're
 * behind live on your own clock, and the server's tables are live's, so each card holds its table and place until you're through.
 */
function YourGames({ league, event, sides, on, held }: { league: string; event: string; sides: Side[]; on: boolean; held: boolean }) {
  const mine = (useMySportsGames().data?.games ?? []).filter((g) => g.league === league && g.event === event);
  const seasons = [...new Set(mine.map((g) => g.seasonId))];
  const reads = useSeasonsGames(seasons, on ? 30_000 : false);
  const leagues = new Set(mine.map((g) => g.leagueId));
  const games = reads.flatMap((r) => r.data?.games ?? []).filter((g) => leagues.has(g.leagueId));
  const pickOf = (leagueId: string) => mine.find((g) => g.leagueId === leagueId)?.pick ?? null;
  if (!mine.length) return null;
  if (!games.length) return <div aria-busy className="mx-4 mt-3 h-36 animate-pulse rounded-[12px] bg-card" />;
  return (
    <section data-sport-cards aria-label="Your games on this game" className="mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 [scrollbar-width:none]">
      {games.map((g) => {
        const pick = sides.find((s) => s.id === pickOf(g.leagueId)) ?? null;
        const near = g.you ? g.table.filter((r) => Math.abs(r.place - g.you!.place) <= 1 || r.place === 1).slice(0, 4) : g.table.slice(0, 4);
        return (
          <article key={g.leagueId} data-sport-card={g.leagueId} className={`flex-none snap-start rounded-[12px] bg-card p-4 ${games.length > 1 ? "w-[calc(100%-28px)]" : "w-full"}`}>
            <div className="flex items-baseline justify-between gap-3">
              <b className="type-caption min-w-0 truncate text-[19px]">{g.name}</b>
              {on && <small className="flex-none text-[12px] font-bold uppercase tracking-[.08em] text-live">Live</small>}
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
  );
}

const ordinalOf = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** The couch's room for this game, as a sheet over the live view (Round 2n: the game stays in sight); what's said goes to its thread. */
function RoomSheet({ open, onOpenChange, league, couchId, event, eventAt, name, reddit, sides, stamp }: { open: boolean; onOpenChange: (o: boolean) => void; league: string; couchId: string | null; event: string; eventAt: string | null; name: string; reddit: RedditComment[]; sides?: { subs: string[]; hidden: string[]; toggle: (sub: string) => void }; stamp?: (at: number) => string | null }) {
  const room = useLeagueRoom(league, open ? couchId : null).data;
  const act = useRoomActions(league, couchId);
  // The room's layers (Round 2n): the couch's, and Reddit's thread as the line has brought it to you (never past your moment).
  const [layer, setLayer] = useState<"couch" | "reddit">(couchId ? "couch" : "reddit");
  const shownText = useRedditText();
  const lines = useMemo(() => (room?.messages ?? []).filter((m) => m.event === event), [room, event]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    try {
      await act.post(t, undefined, { event, eventAt, eventName: name });
      setText("");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="The room" subtitle={name}>
      <div data-sport-room className="flex flex-col gap-3 pb-1">
        {reddit.length > 0 && couchId && (
          <div role="group" aria-label="Who's talking" className="flex gap-2">
            {(["couch", "reddit"] as const).map((l) => (
              <button
                key={l}
                type="button"
                data-room-layer={l}
                aria-pressed={layer === l}
                onClick={() => setLayer(l)}
                className={`h-11 rounded-full px-4 text-[14px] font-semibold ${layer === l ? "bg-foreground text-background" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge"}`}
              >
                {l === "couch" ? "The couch" : `Reddit · ${reddit.length}`}
              </button>
            ))}
          </div>
        )}
        {layer === "reddit" && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            {sides && <SideSwitch subs={sides.subs} hidden={sides.hidden} onToggle={sides.toggle} />}
            <SwearSwitch />
          </div>
        )}
        {layer === "reddit" ? (
          <ol data-room-reddit className="flex flex-col gap-3">
            {[...reddit].reverse().map((c) => (
              <li key={c.id} className="flex items-start gap-2.5">
                {/* Where the game was when it was said (the user, 2026-11-29: short timestamps by the game): "Q2 3:12", "Top 5". */}
                {stamp && <span data-reddit-stamp className="type-num w-[52px] flex-none pt-1 text-[12.5px] text-muted-foreground">{stamp(c.at) ?? "Pre"}</span>}
                <span className="mt-0.5 flex-none rounded-[3px] bg-[#ff4500] px-1.5 py-0.5 text-[11px] font-bold text-white">r/{c.sub}</span>
                <span className="min-w-0 flex-1 text-[15px] leading-snug">{shownText(c.body)}</span>
                <a href={c.url} target="_blank" rel="noopener noreferrer" aria-label="The comment on Reddit" className="grid size-11 flex-none place-items-center text-muted-foreground">
                  <ExternalLink className="size-4" aria-hidden />
                </a>
              </li>
            ))}
          </ol>
        ) : lines.length ? (
          <ol className="flex flex-col gap-2.5">
            {lines.slice(-40).map((m) => (
              <li key={m.id} className="flex items-start gap-2.5">
                <Avatar id={m.userId ?? m.id} name={m.name} size={28} />
                <span className="min-w-0">
                  <b className="text-[13px]">{m.name}</b>
                  <span className="block text-[15px] leading-snug">{m.text}</span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[14px] text-muted-foreground">Nobody&rsquo;s said anything about this game yet.</p>
        )}
        {couchId && layer === "couch" && <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <input
            data-sport-room-input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Say something about ${name}`}
            maxLength={500}
            className="h-12 min-w-0 flex-1 rounded-[4px] bg-card px-3 text-[16px] outline-1 -outline-offset-1 outline-border"
          />
          <button type="submit" aria-label="Send" disabled={!text.trim() || busy} className="grid size-12 flex-none place-items-center rounded-[4px] bg-plate text-plate-foreground disabled:opacity-50">
            <Send className="size-5" aria-hidden />
          </button>
        </form>}
      </div>
    </Sheet>
  );
}
