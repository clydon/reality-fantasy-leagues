"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Eye, Gamepad2, Play as PlayIcon } from "lucide-react";
import { momentAtClock, playAt, playMoment } from "@/lib/sports/clock";
import { readsAtMoment } from "@/lib/sports/moment-read";
import type { Play } from "@/lib/sports/sport";
import { recapStanding, recapYours } from "@/lib/sports/game-glance";
import { kindOf } from "@/lib/game/spans";
import type { RedditComment } from "@/lib/server/reddit";
import { useCouchGames, useGameSeasons, useHome, useLeagueRoom, useRedditBest, useGameViews, type RoomChat, type RoomLine } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Avatar } from "../ui/bars";
import type { CouchDoor } from "../ui/here";
import { JustMe, JustYou } from "../ui/just-me";
import { Sheet } from "../ui/sheet";
import { MoreAction, PlayPlate, TeamMark } from "./parts";
import type { Side } from "./live-strip";
import { clockSecs, countsDown, elapsedClock, gameTimeAt, mmss, periodSeconds, scoringOf } from "./play-words";
import { periodOf } from "./scorebug";
import { startWord } from "@/lib/sports/make-game";
import { useResults } from "./results";
import { holdingsOf } from "./watch-yours";
import { castName } from "../show/moves";
import { glanceCats } from "@/lib/sports/categories-view";
import { SquaresBoard } from "./squares";
import { rotoMine } from "./categories";

// Coming to a game's watch along late or after (BACKLOG 306; docs/design-round/watch-along-late-journey.md, rounds 2 and 3):
// - Watch from: the live view's first view when you've no clock on the game yet, held (nothing of the game shown): the periods and
//   the game clock up front, set to the start of the game, one button that reads the choice, and under it one quieter row, Go live
//   (a game that's on) or Skip to the end (one that's over), which asks once in its own place when the score's held for you.
// - Welcome back: back in the live view 15 minutes or more after you left it with the clock running, everything held under it: Back
//   where you left off, or Carry on (Close carries on, as today).
// - The recap: a game watched to the end, or skipped to it: the result, your games on it, and the game on its own clock (every
//   score, the couch's lines, each team's subreddit's most voted comment a part), each line a way back in at its moment.

/** How long away before Welcome back asks (the user, 2026-11-30: "15 minutes"). */
export const AWAY_MS = 15 * 60_000;

const NOT_YET = "That part of the game hasn't been played yet. Check the clock on your screen.";
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** What waits in the watch along at its moments, never shown. `said`: who's talked, by name; never how much. */
export type Waiting = { said: { who: string; faces: { id: string; name: string }[] } | null; subs: string[]; games: number };

export function WatchFrom(p: {
  league: string;
  /** The game's plays (the final one too). */
  plays: Play[];
  regulation: number;
  firstMoment: number | null;
  over: boolean;
  /** The score is held for you (hidden, watching it as if live, or a final you haven't seen): Go live and Skip ask first. */
  held: boolean;
  /** Where the game is live ("Q2 2:58"), for Go live's line. */
  liveWhere: string | null;
  waiting: Waiting;
  /** The couch's switch (ui/here.tsx), turned here before you're in: just me. Null with nobody on a couch to be told. */
  door: CouchDoor | null;
  onStart: (at: number) => void;
  onHalf: (inning: number) => void;
  onLive: () => void;
}) {
  const sportId = p.league.split("/")[0];
  const baseball = sportId === "baseball";
  // (Somebody only in a game of somebody's couch has the plays and Reddit: that couch's chat isn't theirs, docs/PLAN-ways-in.md.)
  const just = !!p.door && !p.door.on;
  const onCouch = !!useHome().data?.couches.length && !just;
  const plays = p.plays.filter((x) => !x.final);
  const played = new Set(plays.map((x) => x.period));
  const count = Math.max(baseball ? 9 : p.regulation, ...played, 1);
  const [per, setPer] = useState(1);
  const [text, setText] = useState("");
  const [why, setWhy] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const ask = useRef<HTMLDivElement>(null);
  // The ask goes back with a tap anywhere else, or Escape.
  useEffect(() => {
    if (!asking) return;
    const away = (e: PointerEvent) => !ask.current?.contains(e.target as Node) && setAsking(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAsking(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [asking]);
  const here = (n: number) => plays.filter((x) => x.period === n);
  const firstOf = (n: number) => {
    const t = here(n).map(playMoment).filter((x): x is number => x != null);
    return t.length ? Math.min(...t) - 1000 : null;
  };
  /** The period's start as its clock says it ("15:00"; hockey's time left, "20:00"). */
  const startOf = (n: number): string => {
    const secs = here(n).map((x) => clockSecs(x.clock)).filter((x): x is number => x != null);
    if (!secs.length) return "";
    if (elapsedClock(p.league)) return mmss(periodSeconds(n, Math.max(...secs)));
    return mmss(countsDown(plays, n) ? Math.max(...secs) : Math.min(...secs));
  };
  const halfAt = !baseball && p.regulation % 2 === 0 ? p.regulation / 2 : null;
  const words = periodOf(p.league, per, false, null);
  const valid = !text || /^\d{1,2}:\d{2}$/.test(text);
  const label = baseball
    ? per === 1
      ? `Watch from ${startWord("baseball")}`
      : `Watch from the top of the ${ordinal(per)}`
    : !text
      ? per === 1
        ? `Watch from ${startWord(sportId)}`
        : halfAt && per === halfAt + 1
          ? "Watch from the 2nd half"
          : `Watch from the start of the ${words.words}`
      : `Watch from ${words.short} ${text}`;
  // (One line whichever it is: what's under it stays put as Just me is tapped.)
  const line = per === 1 && !text ? (onCouch ? "Plays, chat and Reddit" : "Plays and Reddit") : "Your own clock, from there";
  const go = () => {
    if (baseball) {
      if (per === 1 && p.firstMoment != null) p.onStart(p.firstMoment);
      else p.onHalf(per);
      return;
    }
    if (!text) {
      const at = per === 1 ? (p.firstMoment ?? firstOf(1)) : firstOf(per);
      if (at == null) return setWhy(NOT_YET);
      return p.onStart(at);
    }
    // Hockey: what's typed is TV's time left; ESPN's plays count the time gone.
    const typed = clockSecs(text);
    const asPlays = elapsedClock(p.league) && typed != null ? mmss(periodSeconds(per, Math.max(0, ...here(per).map((x) => clockSecs(x.clock) ?? 0))) - typed) : text;
    const at = momentAtClock(p.plays, per, asPlays, countsDown(plays, per));
    if (at == null) return setWhy(NOT_YET);
    p.onStart(at);
  };
  const other = p.over
    ? { key: "end", title: "Skip to the result", line: "The final score and the recap", ask: "Shows the final now", icon: <Eye className="size-4" aria-hidden /> }
    : { key: "live", title: "Jump to live", line: `${p.liveWhere ? `${p.liveWhere} now · ` : ""}shows the score`, ask: "Shows the score now", icon: <i className="size-2 rounded-full bg-live" aria-hidden /> };
  const w = p.waiting;
  return (
    <>
      <section data-watch-from data-watch-held={p.held || undefined} className="mx-4 mt-4 flex flex-col">
        <h2 className="type-caption text-[28px] leading-none">Watch from</h2>
        <p className="mt-2 text-detail leading-snug text-muted-foreground">Nothing about the game shows until you start.</p>
        <div className="mt-3 rounded-[4px] bg-card p-3.5">
          <div role="radiogroup" aria-label={baseball ? "Inning" : "Period"} className={`grid gap-2 ${baseball ? "grid-cols-5" : count > 4 ? "grid-cols-5" : count === 3 ? "grid-cols-3" : count === 2 ? "grid-cols-2" : "grid-cols-4"}`}>
            {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={per === n}
                data-watch-period={n}
                disabled={!played.has(n)}
                onClick={() => {
                  setPer(n);
                  setText("");
                  setWhy(null);
                }}
                className={`h-11 rounded-[4px] text-row font-bold disabled:opacity-35 ${per === n ? "chosen" : "outline-1 -outline-offset-1 outline-edge"}`}
              >
                {baseball ? n : periodOf(p.league, n, false, null).short}
              </button>
            ))}
          </div>
          {baseball ? (
            <p className="mt-3 text-detail leading-snug text-muted-foreground">{per === 1 ? "From the first pitch, on your own clock." : `Held just before the top of the ${ordinal(per)}: tap at its first pitch.`}</p>
          ) : (
            <form
              className="mt-3 flex items-center gap-3.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (valid) go();
              }}
            >
              <input
                data-watch-clock
                value={text}
                // Digits alone, the colon put in as you type ("1114" is 11:14), as the clock sheet does: a number pad has no colon.
                onChange={(e) => {
                  const d = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setText(d.length > 2 ? `${d.slice(0, -2)}:${d.slice(-2)}` : d);
                  setWhy(null);
                }}
                inputMode="numeric"
                placeholder={startOf(per)}
                aria-label={`The game clock on your screen, ${words.words}`}
                // Its size inline: the phones' 16px rule for fields (globals.css, against iOS's zoom) sits outside Tailwind's layers.
                style={{ fontSize: 40 }}
                className="type-num h-16 w-[148px] flex-none rounded-[4px] bg-background text-center outline-[1.5px] -outline-offset-[1.5px] outline-edge placeholder:text-foreground focus:outline-foreground"
              />
              <span className="min-w-0">
                <b className="block text-row">Game clock</b>
                <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">Type the one on your screen, or keep the {sportId === "hockey" ? "period" : sportId === "soccer" ? "half" : "quarter"}&rsquo;s start</small>
              </span>
            </form>
          )}
        </div>
        {why && (
          <p role="alert" data-watch-why className="mt-2 text-detail text-muted-foreground">
            {why}
          </p>
        )}
        <PlayPlate data="watch-from" title={label} line={line} onClick={go} disabled={!valid} />
        <div className="mt-2.5 min-h-14">
          {asking ? (
            <div ref={ask} role="group" aria-label={`${other.ask}. Show it, or Not yet`} data-watch-ask={other.key} className="flex min-h-14 items-center gap-2 rounded-[4px] py-1.5 pl-3.5 pr-1.5 outline-[1.5px] -outline-offset-[1.5px] outline-foreground">
              <span className="min-w-0 flex-1">
                <b className="block text-row">{other.ask}</b>
                <small className="block text-detail text-muted-foreground">{other.title}</small>
              </span>
              <button type="button" data-watch-show onClick={p.onLive} className="nd-press h-11 rounded-[4px] bg-plate px-3.5 text-[14.5px] font-bold text-plate-foreground">
                Show it
              </button>
              <button type="button" data-watch-not-yet onClick={() => setAsking(false)} className="nd-press h-11 rounded-[4px] px-3.5 text-[14.5px] font-bold outline-1 -outline-offset-1 outline-edge">
                Not yet
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-watch-other={other.key}
              onClick={() => (p.held ? setAsking(true) : p.onLive())}
              className="nd-press flex min-h-14 w-full items-center gap-3 rounded-[4px] px-3.5 py-2 text-left outline-1 -outline-offset-1 outline-edge"
            >
              <span className="grid size-8 flex-none place-items-center rounded-[4px] outline-[1.5px] -outline-offset-[1.5px] outline-edge">{other.icon}</span>
              <span className="min-w-0 flex-1">
                <b className="block text-row">{other.title}</b>
                <small className="mt-0.5 block text-detail text-muted-foreground">{other.line}</small>
              </span>
              <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
            </button>
          )}
        </div>
        {p.door?.turn && <div className="mt-1.5">{just ? <JustYou onBack={() => p.door?.turn?.(true)} /> : <JustMe data="watch-just-me" onClick={() => p.door?.turn?.(false)} />}</div>}
      </section>
      {(w.said || w.subs.length > 0 || w.games > 0) && (
        <section data-watch-waiting className="mx-4 mt-5">
          <h3 className="type-label text-muted-foreground">Waiting at their moments</h3>
          <ul className="mt-1">
            {w.said && (
              <li className="flex min-h-11 items-center gap-2.5 border-b border-border text-row last:border-b-0">
                <span className="flex">
                  {w.said.faces.map((f) => (
                    <span key={f.id} className="-ml-1 rounded-[4px] ring-2 ring-background first:ml-0">
                      <Avatar id={f.id} name={f.name} size={20} />
                    </span>
                  ))}
                </span>
                <span className="min-w-0 truncate">{w.said.who}</span>
                <em className="ml-auto flex-none text-detail not-italic text-muted-foreground">what they said</em>
              </li>
            )}
            {w.subs.length > 0 && (
              <li className="flex min-h-11 items-center gap-2.5 border-b border-border text-row last:border-b-0">
                <span className="flex-none rounded-[3px] bg-[#ff4500] px-1.5 py-px text-badge font-bold text-white">reddit</span>
                <span className="min-w-0 truncate">{w.subs.map((s) => `r/${s}`).join(" and ")}</span>
                <em className="ml-auto flex-none text-detail not-italic text-muted-foreground">game threads</em>
              </li>
            )}
            {w.games > 0 && (
              <li className="flex min-h-11 items-center gap-2.5 border-b border-border text-row last:border-b-0">
                <Gamepad2 className="size-5 flex-none text-muted-foreground" aria-hidden />
                {w.games === 1 ? "Your game on it" : `Your ${w.games} games on it`}
                <em className="ml-auto text-detail not-italic text-muted-foreground">{p.over ? "how it went" : "its table"}</em>
              </li>
            )}
          </ul>
        </section>
      )}
    </>
  );
}

const awayWords = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60_000));
  return m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h ${m % 60} min`;
};

/** Back after a while away with the clock running: the game held under it until you say. Close carries on. */
export function WelcomeBack(p: { open: boolean; awayMs: number; back: string; carry: { title: string; line: string }; onBack: () => void; onCarry: () => void }) {
  return (
    <Sheet open={p.open} onOpenChange={(o) => !o && p.onCarry()} title="Welcome back" subtitle={`You were away ${awayWords(p.awayMs)}. Nothing's shown since.`}>
      <div data-welcome-back className="pb-1">
        <PlayPlate data="welcome-back" title="Back where you left off" line={`${p.back} · your clock starts from there`} onClick={p.onBack} />
        <MoreAction data="welcome-carry" title={p.carry.title} line={p.carry.line} onClick={p.onCarry} />
        <p className="mt-3 text-detail text-muted-foreground">Close carries on, as if you&rsquo;d kept watching.</p>
      </div>
    </Sheet>
  );
}

/**
 * The recap's parts (the user, 2026-11-30): football and basketball each quarter, hockey each period, overtime a part; baseball each
 * inning with a run, and scoreless innings two at a time (a pitchers' duel). From a part's first play to the next's (the last part to
 * 15 minutes past the last play).
 */
export function partsOf(league: string, plays: Play[]): { from: number; to: number; period: number }[] {
  const timed = plays.filter((x) => !x.final && playMoment(x) != null);
  const periods = [...new Set(timed.map((x) => x.period))].sort((a, b) => a - b);
  const first = (n: number) => Math.min(...timed.filter((x) => x.period === n).map((x) => playMoment(x)!));
  const end = Math.max(...timed.map((x) => playMoment(x)!)) + 15 * 60_000;
  const spans = periods.map((n, i) => ({ period: n, from: first(n), to: i + 1 < periods.length ? first(periods[i + 1]) : end }));
  if (!league.startsWith("baseball/")) return spans;
  const total = (s: Record<string, number>) => Object.values(s).reduce((a, b) => a + b, 0);
  const scoreAt = (t: number) => total(playAt(timed, t)?.score ?? {});
  const out: { from: number; to: number; period: number }[] = [];
  let held: { from: number; to: number; period: number } | null = null;
  for (const s of spans) {
    const runs = scoreAt(s.to - 1) > scoreAt(s.from - 1);
    if (runs) {
      if (held) out.push(held);
      held = null;
      out.push(s);
    } else if (held) {
      out.push({ ...held, to: s.to });
      held = null;
    } else held = s;
  }
  if (held) out.push(held);
  return out;
}

type Item = { id: string; at: number; kind: "score" | "couch" | "reddit"; play?: Play; by?: string | null; line?: RoomLine; c?: RedditComment };

/** Your games on this game, how each stands now (the recap's first look: the top and your place), each with how many of the games
 *  its table counts are held from you (lane 6 part 31: a week's Pick'em counts the week's other games; the shield is the results
 *  read's, the Games tab's own). A team's game is read through your mark, which stops before anything hidden, so only this game itself
 *  can hold it (lane 6 part 62: "5 results hidden" under a chip saying Won). */
function useRecapGames(league: string, event: string, mine: { seasonId: string; leagueId: string }[]) {
  const views = useGameViews(mine.map((g) => ({ seasonId: g.seasonId, leagueId: g.leagueId })), false);
  const res = useResults(league, null);
  const leagues = new Set(mine.map((g) => g.leagueId));
  return views
    .filter((g) => leagues.has(g.leagueId))
    .map((g) => {
      const r = res.seen.find((s) => s.r.leagueId === g.leagueId);
      // Unknown yet (the read or the Hide setting): held, as the Games tab is until it knows.
      const held = !res.ready ? 1 : (r?.games ?? []).filter((x) => (!readsAtMoment(g) || x.id === event) && (x.final || (!!x.at && Date.parse(x.at) <= Date.now())) && res.heldOf(x.id)).length;
      return { g, held };
    });
}

/** The couch's games on this game that you're not in (BACKLOG 306 slice 2): a season the game is in, inside the game's span. */
function useCouchOthers(league: string, event: string, couchId: string | null) {
  const games = useCouchGames(couchId, !!couchId).data?.games ?? [];
  const seasons = useGameSeasons(league, event).data?.seasons ?? [];
  return games.filter((c) => {
    if (!c.seasonId || c.you?.playing) return false;
    const at = seasons.find((x) => x.seasonId === c.seasonId);
    if (!at) return false;
    const from = c.span?.from ?? c.start ?? 1;
    return at.episode >= from && at.episode <= (c.span?.to ?? Infinity);
  });
}

export function Recap(p: {
  league: string;
  event: string;
  plays: Play[];
  sides: Side[];
  score: Record<string, number>;
  couchId: string | null;
  /** Watched by yourself (just-me.ts): what you said on it, in place of the couch's. */
  alone?: RoomChat | null;
  /** Your games on it, the row's (lane 6 part 31: the sports list of yours carries only games with a pick, so Squares and Pick a few
   *  were missing here). */
  mine: { seasonId: string; leagueId: string; episode: number }[];
  /** The game whose door brought you here, opened (a squares game to its board). */
  focus: string | null;
  startsAt: string | null;
  /** Where you'd got to before you skipped to the end, if you did. */
  stoppedAt: number | null;
  text: (t: string) => string;
  onWatchFrom: (at: number) => void;
  /** Your calls on it, how each came out (lane 6 part 30: the Calls row's door had no card at the final), after your games. */
  yours?: ReactNode;
  /** A game read at your moment where the server's table can't say it yet (lane 6 part 49: a Betting pool's banks, settled on the
   *  phone at your final while the account's mark catches up): its table and its own words ("Bank 550 · up 50"), by league id. */
  atMoment?: Record<string, { table: { place: number; name: string; you?: boolean }[]; sub: string; chip?: string | null }>;
}) {
  const plays = p.plays.filter((x) => !x.final);
  const [a, b] = p.sides;
  const theirs = useLeagueRoom(p.league, p.couchId).data;
  const room = p.alone ?? theirs;
  const parts = partsOf(p.league, plays);
  const best = useRedditBest(p.league, p.sides.map((s) => s.abbr ?? "").filter(Boolean), p.sides.map((s) => s.short), p.startsAt, parts, parts.length > 0).data?.best ?? [];
  const games = useRecapGames(p.league, p.event, p.mine);
  const others = useCouchOthers(p.league, p.event, p.couchId);
  const nav = useNav();
  const [only, setOnly] = useState<"all" | "couch" | "reddit" | "scores">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [openGame, setOpenGame] = useState<string | null>(p.focus);
  // A door is an event from the row above (the watch along's lookInto, which brings its row into view: data-sport-card): it opens its game.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- once a door, not on every render
  useEffect(() => setOpenGame(p.focus), [p.focus]);
  if (!a || !b) return null;
  const x = p.score[a.id] ?? 0;
  const y = p.score[b.id] ?? 0;
  const head = x >= y ? `${a.short} ${x}, ${b.short} ${y}` : `${b.short} ${y}, ${a.short} ${x}`;
  const scores = scoringOf(plays, [a.id, b.id]);
  const firstAt = Math.min(...plays.map((q) => playMoment(q) ?? Infinity));
  const lastAt = Math.max(...plays.map((q) => playMoment(q) ?? -Infinity));
  const items: Item[] = [
    ...scores.map(({ play, by }) => ({ id: `s:${play.id}`, at: playMoment(play) ?? 0, kind: "score" as const, play, by })),
    ...(room?.messages ?? []).filter((m) => m.event === p.event && m.text).map((m) => ({ id: `c:${m.id}`, at: m.moment ?? Date.parse(m.at), kind: "couch" as const, line: m })),
    // (One said where two parts meet is the best of both.)
    ...best.filter((c, i) => best.findIndex((x) => x.id === c.id) === i).map((c) => ({ id: `r:${c.id}`, at: c.at, kind: "reddit" as const, c })),
  ]
    .filter((it) => only === "all" || (only === "couch" && it.kind === "couch") || (only === "reddit" && it.kind === "reddit") || (only === "scores" && it.kind === "score"))
    .sort((m, n) => m.at - n.at || (m.kind === "score" ? -1 : n.kind === "score" ? 1 : 0));
  const partOf = (at: number) => (at < firstAt ? 0 : at > lastAt + 120_000 ? 999 : (playAt(plays, at)?.period ?? 1));
  const partName = (n: number) => (n === 0 ? "Before the start" : n === 999 ? "After the final" : p.league.startsWith("baseball/") ? `${ordinal(n)} inning` : periodOf(p.league, n, false, null).words);
  const stamp = (at: number) => (at < firstAt ? "Pre" : at > lastAt + 120_000 ? "Final" : (gameTimeAt(p.league, p.plays, at) ?? ""));
  const sideOf = (id: string | null | undefined) => p.sides.find((s) => s.id === id) ?? null;
  // Each line with the part's heading over its first, and "You stopped here" over the first past where you'd got to.
  const rows: { it: Item; heading: string | null; stop: boolean }[] = [];
  let lastPart = -1;
  let stopShown = p.stoppedAt == null;
  for (const it of items) {
    const part = partOf(it.at);
    const stop = !stopShown && p.stoppedAt != null && it.at > p.stoppedAt;
    if (stop) stopShown = true;
    rows.push({ it, heading: part !== lastPart ? partName(part) : null, stop });
    lastPart = part;
  }
  return (
    <section data-recap className="mt-3">
      {/* Who won and the score are in the end's strip right above it, never said again (lane 6 part 62's critique). */}
      <h2 className="sr-only">{head}</h2>
      {games.length + others.length > 0 && (
        <div data-recap-games className="mx-4 mt-1">
          <h3 className="type-label text-muted-foreground">{others.length ? "The couch's games on it" : "Your games on it"}</h3>
          {games.map(({ g, held }) => {
            const here = p.atMoment?.[g.leagueId];
            const one = g.from != null && g.from === g.last && !g.categories;
            const standing = here ? recapStanding({ ...g, one, table: here.table, you: here.table.find((r) => r.you) ?? g.you }, held, here.chip ?? null) : recapStanding({ ...g, one }, held);
            const { badge, won } = standing;
            const sub = here && !held && standing.sub !== "Settling" && standing.sub !== "Nobody scored" ? here.sub : standing.sub;
            // Your one game on it is the row pinned over this, its place and who won it (lane 6 part 64: your place was said four times on
            // one screen): the card says what yours did in it, and is the way to its page.
            const alone = !!here && !held && games.length + others.length === 1;
            const mineIn = p.mine.find((m) => m.leagueId === g.leagueId) ?? null;
            const seasonId = mineIn?.seasonId ?? null;
            // What yours did in it (lane 6 part 63): your players on these two teams, or, once the season's over, its last week by categories.
            const team = held || !mineIn ? [] : holdingsOf(g, mineIn.episode).filter((h) => h.team && p.sides.some((s) => s.name === h.team));
            const cats = held || !g.over ? undefined : glanceCats(g);
            const yours = (cats?.by === "roto" ? rotoMine(g)?.words : null) ?? recapYours({ team: team.map((h) => ({ name: castName({ name: h.name, role: h.role ?? "P", last: h.last }, { cast: team }), points: h.points, bench: h.bench || h.counts === false })), week: cats?.by === "roto" ? null : cats?.week, n: cats?.n });
            // Squares opens to its board (lane 6 part 31: its door at the final landed here, on a row with no board): the pays and whose
            // squares won, as on its page. Its row's door opens it; a tap folds it.
            const board = !!g.squares && !!seasonId;
            const open = board && openGame === g.leagueId;
            const row = (
              <>
                <span className="grid size-9 flex-none place-items-center rounded-[4px] bg-secondary">
                  <Gamepad2 className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  {/* On its own game's watch along a game is its kind (lane 6 part 26; part 44: the final's card read "Pick a few · Bills
                      at Chiefs, W…" under Bills at Chiefs' own score). */}
                  <b className="block truncate text-row">{kindOf(g.name)}</b>
                  {/* Two lines rather than cut: a title game's says the race and who's still to play. */}
                  {!alone && <small className="mt-0.5 line-clamp-2 block text-detail text-muted-foreground">{sub}</small>}
                  {yours && <small data-recap-yours className="mt-0.5 line-clamp-2 block text-detail text-foreground/85">{yours}</small>}
                </span>
                {badge && !alone && <span className={`flex-none text-detail font-bold ${won ? "text-good" : "text-muted-foreground"}`}>{badge}</span>}
              </>
            );
            if (!board)
              return (
                // Its page, on this matchup (lane 6 part 61: a finished game's card opened nothing).
                <button
                  key={g.leagueId}
                  type="button"
                  data-recap-game={g.leagueId}
                  data-sport-card={g.leagueId}
                  disabled={!seasonId}
                  onClick={() => seasonId && nav.push(paths.gameOn(seasonId, g.leagueId, p.event))}
                  className="nd-press mt-2 flex min-h-16 w-full items-center gap-3 rounded-[4px] bg-card px-3.5 py-2.5 text-left"
                >
                  {row}
                  <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
                </button>
              );
            return (
              <div key={g.leagueId} data-recap-game={g.leagueId} data-sport-card={g.leagueId} className="mt-2 rounded-[4px] bg-card px-3.5 py-2.5">
                <button type="button" aria-expanded={open} onClick={() => setOpenGame(open ? null : g.leagueId)} className="flex min-h-11 w-full items-center gap-3 text-left">
                  {row}
                  <ChevronDown className={`size-5 flex-none text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
                </button>
                {open && <SquaresBoard g={g} seasonId={seasonId!} league={p.league} inset />}
              </div>
            );
          })}
          {others.map((c) => (
            <button
              key={c.leagueId}
              type="button"
              data-recap-other={c.leagueId}
              onClick={() => c.seasonId && nav.push(paths.gameOn(c.seasonId, c.leagueId, p.event))}
              className="nd-press mt-2 flex min-h-16 w-full items-center gap-3 rounded-[4px] bg-card px-3.5 py-2.5 text-left"
            >
              <span className="flex flex-none -space-x-1.5">
                {c.faces.slice(0, 3).map((f) => (
                  <Avatar key={f.userId} id={f.userId} name={f.name} size={24} />
                ))}
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-row">{c.runners[0] ? `${c.runners[0]}'s ${(c.gameName || c.name).replace(/\s*·\s*(Game|Week|Episode)\s*\d+.*$/i, "")}` : c.name}</b>
                <small className="mt-0.5 block truncate text-detail text-muted-foreground">
                  {c.players} {c.players === 1 ? "player" : "players"} · you weren&rsquo;t in it
                </small>
              </span>
              <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
            </button>
          ))}
        </div>
      )}
      {p.yours}
      <div role="radiogroup" aria-label="Show" className="mx-4 mt-4 flex gap-1.5">
        {(
          [
            ["all", "Everything"],
            ["couch", "The couch"],
            ["reddit", "Reddit"],
            ["scores", "Scores"],
          ] as const
        ).map(([k, t]) => (
          <button key={k} type="button" role="radio" aria-checked={only === k} data-recap-only={k} onClick={() => setOnly(k)} className={`h-9 whitespace-nowrap rounded-[3px] px-3 text-body-small font-bold ${only === k ? "chosen" : "outline-1 -outline-offset-1 outline-edge"}`}>
            {t}
          </button>
        ))}
      </div>
      <ol data-recap-line aria-label="The watch along, on the game's time" className="mt-1 px-4 pb-2">
        {rows.map(({ it, heading, stop }) => {
          const when = stamp(it.at);
          const open = openId === it.id;
          return (
            <li key={it.id}>
              {stop && (
                <p data-recap-stopped className="my-3 flex items-center gap-2.5 text-detail font-bold before:h-px before:flex-1 before:bg-edge after:h-px after:flex-1 after:bg-edge">
                  You stopped here <span className="font-normal text-muted-foreground">· since you left</span>
                </p>
              )}
              {heading && <h4 className="type-label pb-1.5 pl-[64px] pt-4 text-muted-foreground">{heading}</h4>}
              <button
                type="button"
                data-recap-item={it.kind}
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : it.id)}
                className="grid w-full grid-cols-[56px_1fr] gap-2 py-1.5 text-left"
              >
                <span className="type-num pt-1.5 text-[12.5px] text-muted-foreground">{when}</span>
                {it.kind === "score" && it.play ? (
                  <span className={`flex min-h-12 items-center gap-2.5 rounded-[4px] bg-secondary py-2 pl-2.5 pr-3 ${open ? "outline-[1.5px] outline-foreground" : ""}`}>
                    {sideOf(it.by) && <TeamMark abbr={sideOf(it.by)!.abbr} color={sideOf(it.by)!.color} alt={sideOf(it.by)!.alt} size="sm" team={`team:${p.league}:${it.by}`} />}
                    <span className="line-clamp-2 min-w-0 flex-1 text-body-small leading-snug">{shortPlay(it.play.text ?? "")}</span>
                    <span className="type-num flex-none text-num tabular-nums">
                      {it.play.score[a.id] ?? 0}–{it.play.score[b.id] ?? 0}
                    </span>
                  </span>
                ) : it.kind === "couch" && it.line ? (
                  <span className={`min-w-0 rounded-[4px] bg-chyron/[.09] px-2.5 py-1.5 outline-1 -outline-offset-1 ${open ? "outline-[1.5px] outline-foreground" : "outline-chyron/30"}`}>
                    <span className="flex items-center gap-1.5 text-[12.5px] font-bold">
                      <Avatar id={it.line.userId ?? it.line.id} name={it.line.name} size={20} />
                      {it.line.name}
                    </span>
                    <span className="mt-0.5 block text-[14.5px] leading-[1.35]">{it.line.text}</span>
                  </span>
                ) : it.c ? (
                  <span className={`min-w-0 text-[14.5px] leading-[1.35] ${open ? "rounded-[4px] outline-[1.5px] outline-offset-2 outline-foreground" : ""}`}>
                    <span className="mr-1.5 inline-block rounded-[3px] bg-[#ff4500] px-1.5 py-px align-[1px] text-[10.5px] font-extrabold text-white">r/{it.c.sub}</span>
                    <span className="mr-1.5 text-[12px] font-bold text-muted-foreground">+{it.c.score}</span>
                    {p.text(it.c.body)}
                  </span>
                ) : null}
              </button>
              {open && it.at >= firstAt && it.at <= lastAt && (
                <div className="mb-2 ml-[64px] flex items-center gap-2.5">
                  <button type="button" data-recap-watch onClick={() => p.onWatchFrom(it.at - 1000)} className="nd-press inline-flex h-11 flex-none items-center gap-1.5 whitespace-nowrap rounded-[4px] bg-plate px-3.5 text-[14.5px] font-bold text-plate-foreground">
                    <PlayIcon className="size-4" aria-hidden />
                    Watch from {when}
                  </button>
                  <small className="text-detail leading-snug text-muted-foreground">The plays and the chat from there, on your clock</small>
                </div>
              )}
            </li>
          );
        })}
        {!items.length && <li className="py-3 text-detail text-muted-foreground">Nothing here yet.</li>}
      </ol>
    </section>
  );
}

/** A scoring play in a few words: ESPN's text without its formation, holders and snappers, and its extra point. */
const shortPlay = (t: string) =>
  t
    .replace(/^\s*\([^)]*\)\s*/, "")
    .replace(/,?\s*\b(Center|Holder)-[A-Z][\w.'-]*/g, "")
    .replace(/\.?\s*[A-Z]\.?\w+ extra point is .*$/i, "")
    .replace(/\s+([,.])/g, "$1")
    .trim()
    .slice(0, 110);
