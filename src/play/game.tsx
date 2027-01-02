"use client";

// Playing (docs/design-round/guests-shape.md; the drawn frames: now-replay, now-quiet, call, result, table): the built watch along's own parts, the
// field, a question with its two answers and the chips, the play log, and round them your points, what you've got riding, and what's next.
import { createContext, memo, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import { resultOf, viewOf, type CallView } from "../lib/sports/call-view";
import { chipsOf, isDouble, mostOf } from "../lib/sports/call-points";
import { quickOf } from "../lib/sports/quick";
import { paceWords } from "../lib/sports/ask-pace";
import { askNamed } from "../lib/sports/ask-words";
import { lineOn } from "../lib/sports/quick-football";
import { knownWhen, soonestOf, waitWords } from "../lib/sports/riding";
import { byWords, StartWord } from "../lib/sports/make-game";
import { surname as surnameOf } from "../lib/sports/matchup-game";
import { ordinal, Sheet, Fields, Fit, textScale } from "./parts";
import { CatchingUp, OLD, STEP } from "../new/sports/catching-up";
import { SpotStrip, type FieldState, type Side } from "../new/sports/live-strip";
import { downOf, MarkWithBall, ScoreClock } from "../new/sports/score-clock";
import { answersOn, Climb, Mark, shirtsOf } from "../new/sports/midgame/parts";
import { backWords, factOf, whyWords } from "../new/sports/midgame/fact";
import { LineAt } from "../new/sports/midgame/field-line";
import { Fewer, OftenPick, RideRow } from "../new/sports/midgame/night-parts";
import { nowOffered, offeredFewer, setOften, useOften } from "../new/sports/midgame/switches";
import { Table, type OnTable, type TableProps } from "../new/sports/midgame/table";
import { FootballLog } from "../new/sports/play-log";
import { clockSecs } from "../new/sports/play-words";
import { useWakeLock } from "../new/ui/keep-awake";
import { netOf, YOU, type Alone, type Asked } from "./alone";
import type { Card } from "./board";
import { COMPUTERS, isBot } from "./computers";
import { linesOf } from "./espn";
import type { Me } from "./keep";
import { Pet } from "./pet";
import { recordOf, saidBy, type Tally } from "./record";
import { BreakPlays } from "./break-log";
import { isFootball } from "./sports";
import { Table as Standings } from "./table";
import { Team } from "./team";
import { clockAt, endedBy, extraTime, partShort } from "./times";
import { YouRow, type Clock } from "./you-row";
import type { Asker } from "./room/asking";
import type { AtTop } from "./room/where";
import type { Trouble } from "./use-game";

const SLANT = "polygon(0 0,100% 0,calc(100% - 12px) 100%,0 100%)";
const people = (g: Alone) => g.facts.people as Record<string, { team: string | null }>;
/** The app's own view of it, with who and what in the question itself: here somebody may never have seen one before, and what makes it make sense was in the
 *  small line over it ("Do they get to 10": who, and ten what?). */
export const viewFor = (g: Alone, a: Asked): CallView => {
  const v = viewOf(a.q.make, a.q.at, g.plays, g.facts.sides, people(g));
  const team = g.facts.sides.find((s) => s.id === v.team)?.short;
  const who = a.q.make.ofName;
  const ask = v.ask
    .replace(/^Do they get to (\d+)/, "Do the two teams get to $1 points")
    .replace(/^Gets to (\d+)/, (x, n) => (who ? `Does ${who} get to ${n}${/yards/.test(a.q.text) ? " yards" : ""}` : x))
    .replace(/^Do they/, team ? `Do the ${team}` : "Do they");
  return { ...v, ask, lead: v.lead.replace(/, both teams together$/, "") };
};
export const label = (v: CallView, answer: string | null | undefined) => v.answers.find((a) => a.value === answer)?.label ?? answer ?? "";

/** The way in: you and the computers on the two teams' halves, while the game's being read; then they part on it. */
export function Landing({ card, gone, late }: { card: Pick<Card, "teams">; gone: boolean; /** It's taking a while. */ late: boolean }) {
  return (
    <div className={`absolute inset-0 z-40 ${gone ? "pointer-events-none" : ""}`} data-landing={gone ? "gone" : "on"} aria-hidden={gone}>
      <Fields sides={card.teams} parted={gone} />
      <div className={`absolute inset-0 flex flex-col px-4 pb-[calc(28px+env(safe-area-inset-bottom,0px))] pt-10 transition-opacity duration-200 ${gone ? "opacity-0" : ""}`}>
        <b className="type-title">
          <Fit max={64}>{card.teams.map((t) => t.name).join(" at ")}</Fit>
        </b>
        <p role="status" className="gl-22 mt-3 font-bold">{late ? "Getting the game" : `You and ${COMPUTERS.length} bots`}</p>
        <ul className="mt-auto flex items-end justify-between" aria-hidden>
          {[YOU, ...COMPUTERS.map((c) => c.id)].map((id, i) => (
            <li key={id} className="gl-land" style={{ animationDelay: `${i * 55}ms` }}>
              <span className={`block rounded-[3px] ${id === YOU ? "outline-[2.5px] outline-offset-2 outline-white" : ""}`}>
                <Pet id={id} size={id === YOU ? 60 : 40} />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** What a room has round the same game (room/night.tsx): its letters, everybody in place of the plays alone, what you say, and what's said to all. */
export interface RoomParts {
  /** The top, in place of the game's own: where you are in it (room/where.tsx). */
  at?: (x: AtTop) => ReactNode;
  /** Stopped, the field's put away: the top says where, and the last play. */
  still?: boolean;
  /** Just over the talk, and where it would go on. */
  late?: ReactNode;
  gone?: ReactNode;
  /** Nobody's touched it for a while: the phone may go dark. */
  idle?: boolean;
  /** Over all of it, and none of it the room's: a game of your own (room/couch-line.tsx). */
  top?: ReactNode;
  /** Beside the clock. */
  code: ReactNode;
  /** How far behind your television is, in place of Live. */
  behind: ReactNode;
  /** Over your line: the host's row. */
  bar?: ReactNode;
  column: ReactNode;
  foot: ReactNode;
  card?: ReactNode;
  /** In a question's place, on a question's graphic, while the game has nothing there; `key`: the same one, whatever it's come to. */
  tile?: { key: string; body: ReactNode; /** A question of its own, on the table. */ wide?: boolean } | null;
  /** One line over the talk. */
  row?: ReactNode;
  /** Whose question one is, where it's somebody's (room/asking.tsx): over it, in place of its own picture, and their color. */
  by?: (a: Asked) => Asker | null;
  /** People can ask one here. Under the score: yours, while it waits, or whose is next; and how often you're asked is changed there. */
  asking?: { yours: Clock | null; next: Pick<Clock, "big" | "face"> | null } | null;
  /** For whoever wants numbers (room/numbers-parts.tsx): beside an open question and under it, and what the score and your points open. */
  asks?: (a: Asked) => { button: ReactNode; body: ReactNode };
  onScore?: () => void;
  onNight?: () => void;
  /** Your line opens the room's own sheet. */
  onTable: () => void;
  /** How many are playing. */
  of: number;
}
/** A score that's still in the air: its play, till the ball lands. Nothing under the field says it before the field does. */
export const LandingContext = createContext<string | null>(null);
export function Game({ game: g, now, me, trouble, day, onLeave, room }: { room?: RoomParts; game: Alone; now: number; me: Me | null; trouble: Trouble; /** "Monday’s game". */ day: string; onLeave: () => void }) {
  const [field, setField] = useState<FieldState | null>(null);
  const [open, setOpen] = useState(false);
  /** How tall the graphic is: what's under it starts below it, whatever it has to say. */
  const [tall, setTall] = useState(0);
  useWakeLock(!g.finished && !room?.idle, { maxMs: Infinity });
  const { sides, league } = g.facts;
  /** What a game of it begins with, where the clock would be. */
  const START = StartWord(league);
  const [away, home] = sides;
  const plays = g.plays;
  // (What everybody's done so far: hockey's strip has the shots, baseball's the pitches. Football's and basketball's go by the plays.)
  const lines = useMemo(() => linesOf({ plays }), [plays]);
  const last = plays[plays.length - 1];
  const live = g.mode === "live";
  const table = g.table(now);
  const you = table.find((r) => r.you)!;
  // A score comes up as the ball lands, never before it (the field says when).
  const score = field?.hold ?? last?.score ?? {};
  const [a, h] = [score[away.id] ?? 0, score[home.id] ?? 0];
  const up = g.up;
  const often = useOften();
  useEffect(() => {
    g.askMe(often);
  }, [g, often]);
  const [fewer, setFewer] = useState<{ done: boolean; until: number } | null>(null);
  /** Put away. The first of a game, and whether you'd like fewer is asked in its place, once: nobody has to go looking for it. */
  const skip = useCallback(() => {
    const at = Date.now();
    g.pass(at);
    if (!g.paced || g.often !== "all" || g.ended || offeredFewer(g.saved.event)) return;
    nowOffered(g.saved.event);
    setFewer({ done: false, until: at + FEWER_MS });
  }, [g]);
  const card = up && g.current && !up.also?.length ? cardOf(g, g.current, now, skip, room?.asks?.(g.current), room?.by?.(g.current)) : null;
  const less = !up && fewer && now < fewer.until ? fewer : null;
  const tile = up || less ? null : room?.tile;
  // Yours still running, whichever's known soonest first: two of them, and how many more.
  const riding = soonestOf(g.saved.asked.filter((x) => x.mine && !x.late && !x.told && x !== g.current), (x) => x.q.make);
  const lined = riding.find((x) => lineOn(x.q.make, home.id) != null);
  const line = lined && lineOn(lined.q.make, home.id);
  const asked = g.saved.asked.filter((x) => x.seen).length;
  const where = !last ? START : partShort(league, last.period);
  const between = endedBy(league, last);
  // What's here is too old to be read as now: the clock says so, and the rest that's as old steps back, till something comes. The day's scores can have the clock before the plays are in.
  const old = g.old(now);
  const ahead = g.ahead(now);
  const aheadQ = ahead && (extraTime(league, ahead.period) ? "OT" : partShort(league, ahead.period));
  const clock = ahead ? (ahead.between === "half" ? "Halftime" : ahead.between ? `End of ${aheadQ}` : `${aheadQ} ${ahead.clock}`) : old ? <CatchingUp signal={trouble === "signal"} /> : g.ended ? "Final" : between === "half" ? "Halftime" : between ? `End of ${where}` : last ? `${where} ${clockAt(league, last) ?? ""}` : where;
  return (
    <div data-watch-along data-play={up?.phase ?? "watch"} data-mode={g.mode} data-question={asked} data-reached={plays.length} className="dark absolute inset-0 flex flex-col overflow-hidden bg-[#0b0a10] text-foreground">
      {room?.top && <div className="peer flex-none empty:hidden">{room.top}</div>}
      {room?.at ? (
        room.at({ score: { [away.id]: a, [home.id]: h }, down: old || g.finished ? null : downOf(field, sides), old: old && !ahead, signal: trouble === "signal", ahead: ahead ? `${aheadQ} ${ahead.between ? "0:00" : ahead.clock}` : null, half: ahead ? ahead.between === "half" : last?.kind === "end-of-half" && last.period === 2 })
      ) : (
        <header className="grid grid-cols-[44px_1fr_auto] items-center gap-2 px-4 pt-[calc(10px+env(safe-area-inset-top,0px))] peer-[:not(:empty)]:pt-2">
          <button type="button" data-leave aria-label="Leave the game" onClick={onLeave} className="nd-press grid size-11 place-items-center rounded-full bg-card focus-visible:outline-2 focus-visible:outline-foreground">
            <X className="size-5" aria-hidden />
          </button>
          <button type="button" disabled={!room?.onScore} onClick={room?.onScore} className={`nd-press flex min-h-11 items-center gap-1.5 justify-self-start max-[379px]:gap-1 ${STEP} ${old ? OLD : ""} focus-visible:outline-2 focus-visible:outline-foreground`} aria-label={`${away.short} ${a}, ${home.short} ${h}${room?.onScore ? ". The two teams side by side" : ""}`} data-score={`${a}-${h}`}>
            <MarkWithBall id={away.id} field={field}>
              <Team side={away} size="sm" tonight />
            </MarkWithBall>
            <b className={`type-num gl-30 w-8 text-center leading-none max-[379px]:w-7 ${a >= h ? "" : "text-muted-foreground"}`}>{a}</b>
            <b className={`type-num gl-30 w-8 text-center leading-none max-[379px]:w-7 ${h >= a ? "" : "text-muted-foreground"}`}>{h}</b>
            <MarkWithBall id={home.id} field={field}>
              <Team side={home} size="sm" tonight />
            </MarkWithBall>
          </button>
          <ScoreClock
            down={old || g.ended ? null : downOf(field, sides)}
            old={old && !ahead}
            beside={room?.code}
            where={clock}
            tag={{ "data-signal": live || (room && trouble) ? (trouble ?? "live") : "back" }}
            state={
              <>
                {live && !g.ended && !old && <i aria-hidden className={`size-2 flex-none rounded-full ${trouble ? "bg-edge" : "bg-live"}`} />}
                {/* Old, it isn't live, and the down's place has said what's up. How far behind your television is stays: it's yours to change. */}
                {old ? (room && g.behind ? room.behind : "\u00a0") : trouble === "signal" && (live || room) && !g.ended ? "No signal" : !live ? "Replay" : g.ended ? "" : trouble ? "Waiting" : (room?.behind ?? "Live")}
              </>
            }
          />
        </header>
      )}

      {room?.bar}
      {/* You: your points, your place, and the way to everything of yours. */}
      <div className="relative mx-4 mt-2 flex-none">
      {/* Your own points, in a room, are how your night's gone; the rest of the row's everybody's. */}
      {room?.onNight && <button type="button" data-your-night aria-label={`${you.bank} points. Your night`} onClick={room.onNight} className="absolute inset-y-0 left-0 z-10 w-[118px] rounded-l-[4px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground" />}
      <YouRow clock={clockFor(g, now, room?.asking)} rows={table} words={room && room.of > 1 ? `points, ${room.of} playing` : "points"} onOpen={() => (room ? room.onTable() : setOpen(true))} />
      </div>

      {/* Read out in its turn: the question, then its answers (the pair's own labels), then the chips. */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div data-old={old || undefined} hidden={room?.still} className={`relative mt-1.5 flex-none [&>section]:mt-0 ${STEP} ${old ? OLD : ""}`}>
          <SpotStrip sides={sides} plays={plays} lines={lines} people={g.facts.people} onField={setField} rest={{ sport: league.split("/")[0], words: START }} />
          {line != null && plays.length > 0 && <LineAt yard={line} color={room?.by?.(lined!)?.colour} />}
        </div>
        <div className="relative mt-1 flex min-h-0 flex-1 flex-col border-t border-border">
          <div data-mid-place className="pointer-events-none absolute inset-x-0 top-px z-10 overflow-hidden pb-10">
            <Cards g={g} card={card} onTall={setTall} />
            {card ? null : up && g.current ? (
              <Plate key={up.key} onTall={setTall}>
                <CameAll g={g} ids={[up.key, ...(up.also ?? [])]} now={now} />
              </Plate>
            ) : less ? (
              <Plate key="fewer" wide onTall={setTall}>
                <Fewer
                  done={less.done}
                  league={league}
                  where={room?.asking ? "Ask" : undefined}
                  onLess={() => (setOften("big"), setFewer({ done: true, until: Date.now() + FEWER_MS }))}
                  onUndo={() => (setOften("all"), setFewer(null))}
                />
              </Plate>
            ) : (
              tile && (
                <Plate key={tile.key} wide={tile.wide} onTall={setTall}>
                  {tile.body}
                </Plate>
              )
            )}
          </div>
          <div className="flex min-h-0 flex-1 flex-col" style={{ paddingTop: up || tile || less ? tall + (card || less ? 2 : 14) : 0 }}>
            {(!room || trouble || g.back || g.off) && <Note g={g} asked={asked} day={day} trouble={trouble} />}
            {/* The room's own graphic goes over it: nothing's riding on that, and the talk has the height. */}
            {!tile && !up && riding.slice(0, 2).map((a, i, shown) => <Riding key={a.q.id} g={g} a={a} more={i === shown.length - 1 ? riding.length - shown.length : 0} now={now} by={room?.by?.(a)} onOpen={() => setOpen(true)} />)}
            {room?.row}
            {room?.late}
            {(room && <LandingContext value={(field?.hold && last?.id) || null}>{room.column}</LandingContext>) ?? (
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none]" tabIndex={0} role="region" aria-label="The plays, newest first">
                {plays.length > 0 && (isFootball(league) ? <FootballLog plays={plays} sides={sides} league={league} scoresOnly={false} live={live && !g.ended} /> : <BreakPlays facts={g.facts} plays={plays} />)}
              </div>
            )}
            {room?.gone}
          </div>
          {room?.card}
        </div>
      </div>
      {room ? room.foot : <Foot g={g} asked={asked} now={now} trouble={trouble} onSkip={skip} />}
      <Sheet open={open} onClose={() => setOpen(false)} title={room ? "Your questions" : "Points"} line={room ? undefined : "Everyone began with 200"}>
        {!room && <Standings rows={table} me={me} />}
        <Yours g={g} now={now} bare={!!room} />
        {g.paced && !g.ended && !room?.asking && <OftenPick at={often} league={league} onPick={setOften} />}
      </Sheet>
    </div>
  );
}
/** How long it's asked whether you'd like fewer, and how long it says you've got them. */
const FEWER_MS = 8_000;

const minutes = (ms: number) => ((s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`)(Math.max(0, Math.ceil(ms / 1_000)));
/** When to look back (you-row.tsx): how long the one that's up has, else when the next comes. Nothing of it played back, where it waits for you, nor in the dark. */
function clockFor(g: Alone, now: number, asking?: RoomParts["asking"]): Clock | null {
  const up = g.up;
  if (g.mode === "back" || g.ended) return null;
  if (up && (up.phase === "ask" || up.phase === "mine") && !g.held) return { words: "To answer", big: minutes(up.since + up.ms - now), runs: true };
  if (asking?.yours) return asking.yours;
  if (g.often === "none") return { words: "Questions", big: "Off", runs: false };
  const n = g.next(now);
  if (!n) return null;
  // (Asked for only the big ones, the next break may have nothing for you: no count to it.)
  if (n.k === "at" && g.often === "big") return { words: "Next question", big: "At a break", runs: false };
  if (n.k === "at") return { words: "Next question", big: minutes(n.at - now), runs: true };
  if (n.k === "break" && asking?.next && g.often === "all") return { words: "Next question", ...asking.next, runs: false };
  return { words: n.k === "none" ? "Questions" : "Next question", big: n.k === "none" ? "That’s all" : n.part ? `${n.k === "half" ? "After" : "In"} the ${n.part}` : n.k === "half" ? "At the half" : n.k === "second" ? "In the 3rd" : "At a break", runs: false };
}

/** The graphic a question's on, from behind the field (sports/midgame/midgame.tsx Plate: its own move and shape). As wide as what it's over: stopped short, what was under it showed beside
 *  it (the user, 2026-12-26: "This gap feels off"). */
function Plate({ onTall, wide = false, children }: { onTall: (px: number) => void; /** A question's: the page's width, on its own ground (sports/midgame/table.tsx). */ wide?: boolean; children: ReactNode }) {
  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el) return;
      const ro = new ResizeObserver(() => onTall(el.offsetHeight));
      ro.observe(el);
      return () => ro.disconnect();
    },
    [onTall]
  );
  if (wide)
    return (
      <div ref={ref} className="pointer-events-auto relative motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both]">
        {children}
      </div>
    );
  return (
    <div ref={ref} className="pointer-events-auto relative ml-4 motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both]" style={{ width: "min(560px, calc(100% - 16px))", filter: "drop-shadow(0 10px 18px rgba(0,0,0,.5))" }}>
      <div className="relative bg-plate text-plate-foreground" style={{ clipPath: SLANT }}>
        {children}
      </div>
    </div>
  );
}

/** A question as the table's drawn from it, and by what it's drawn again. */
interface Shown {
  key: string;
  sig: string;
  /** The question's, for what reads the page. */
  id: string;
  phase: string;
  came: string | null;
  props: TableProps;
}
/** A phone with little to spare, as its own words measure it. */
const small = () => typeof window !== "undefined" && window.innerHeight / textScale() < 700;

function cardOf(g: Alone, a: Asked, now: number, onSkip: () => void, numbers?: { button: ReactNode; body: ReactNode }, by?: Asker | null): Shown {
  const v = viewFor(g, a);
  const { sides, league } = g.facts;
  const up = g.up!;
  const phase = up.phase === "result" ? "told" : up.phase;
  const open = phase === "ask" || phase === "mine";
  // (One of yours that came after the snap isn't on it.)
  const mine = a.late ? null : (a.mine?.answer ?? null);
  const left = g.left(now);
  const bet = a.mine && !a.late ? a.mine.bet : g.stake(now);
  const call = phase === "told" ? g.calls(now, true)[g.saved.asked.indexOf(a)] : null;
  const theirs = call ? call.answers.filter((x) => !x.you) : g.landed(now);
  const on: OnTable[] = [...(mine ? [{ who: YOU, name: "You", you: true, answer: mine, bet }] : []), ...theirs.map((x) => ({ who: x.who, name: x.name, you: false, bot: isBot(x.who), answer: x.answer, bet: x.bet ?? 0 }))];
  // (Live it's open its whole minute, whoever's in: nobody's waited for.)
  const waiting = g.mode === "back" ? g.thinking(now).map((w) => w.name) : [];
  const make = a.q.make;
  const pile = a.late ? [] : g.pile;
  const doubled = isDouble(make) && !mine && !pile.length && g.saved.asked.find((x) => isDouble(x.q.make)) === a;
  const st = phase === "told" ? g.standing(a, now) : null;
  const paid = phase === "told" ? g.betOn(a, now) : null;
  const off = !!call && (call.off || !!call.right?.includes("off"));
  const words = !open
    ? null
    : g.dark && mine
      ? g.late ? "No signal. It’ll count" : "No signal. It counts if you’re back ten seconds after it shuts"
      : mine
        ? null
        : left <= 0
          ? g.saved.asked.some((x) => x.mine?.bet && !x.told) ? "All your points are on others. This still counts" : "Out of points. This still counts"
          : doubled
            ? `${paceWords(league).late}. Chips are double`
            : null;
  const props: TableProps = {
    id: a.q.id,
    lead: by?.lead ?? v.lead,
    ask: by?.lead ? askNamed(v.ask, make.ofName) : v.ask,
    mark: by?.faces?.(40) ?? <Mark v={v} sides={sides} league={league} />,
    asker: by?.faces?.(20),
    aside: open ? numbers?.button : undefined,
    middle: open ? numbers?.body : (st && (v.track || st.both) ? <Climb v={v} s={st} league={league} mine={mine} tall /> : undefined),
    league,
    answers: answersOn(v, { odds: a.q.odds, sides, league, shirts: shirtsOf(sides, g.facts.people) }),
    phase,
    bet: a.q.odds ? bet : null,
    left,
    chips: chipsOf(make),
    most: mostOf(make),
    pile,
    on,
    waiting: phase === "ask" ? g.inAlready(now) : [],
    told: call ? { right: off ? null : (call.right?.[0] ?? null), fact: factOf(g.plays, v, st!, off, g.off || !!st!.why, quickOf(make.part?.asks)?.sport.fact), points: netOf(paid) } : null,
    note: call ? <Came g={g} a={a} v={v} now={now} /> : phase === "closed" ? (g.dark ? "No signal. " : "") + (a.late ? snapped(a, league) : `We’ll know ${known(g, a)}`) : null,
    words,
    onSkip: g.room ? onSkip : undefined,
    onAnswer: open ? (x) => g.choose(x, Date.now()) : undefined,
    onChip: open ? (n) => g.chip(n, Date.now()) : undefined,
    onBack: open ? () => g.less(Date.now()) : undefined,
    tight: small(),
  };
  return { key: `${a.q.id}:${phase === "told"}`, sig: JSON.stringify([phase, on, bet, left, pile, waiting, words, up.ms, props.waiting, props.told, by?.sig, numbers?.body ? now : 0, g.plays.length]), id: a.q.id, phase: up.phase, came: call ? (off ? "off" : !mine ? "off" : call.right?.includes(mine) ? "won" : "lost") : null, props };
}
/** The one that's up, drawn again only as something about it changes (the page round it is every second); and as it's done with, back behind the field. */
const Drawn = memo(Table);
function Cards({ g, card, onTall }: { g: Alone; card: Shown | null; onTall: (px: number) => void }) {
  const [last, setLast] = useState<{ card: Shown; up: boolean } | null>(null);
  if (card ? card.key !== last?.card.key || card.sig !== last.card.sig || !last.up : last?.up) setLast({ card: card ?? last!.card, up: !!card });
  if (!last) return null;
  if (!last.up)
    return (
      <div key={`gone:${last.card.key}`} aria-hidden inert className="tb-gone absolute inset-x-0 top-0" onAnimationEnd={(e) => e.target === e.currentTarget && setLast(null)}>
        <Drawn {...last.card.props} onAnswer={undefined} />
      </div>
    );
  return (
    <Plate key={last.card.key} wide onTall={onTall}>
      <Question g={g} card={last.card} />
    </Plate>
  );
}
function Question({ g, card }: { g: Alone; card: Shown }) {
  return (
    <div
      data-ask={card.came ? undefined : card.id} data-phase={card.phase} data-came={card.came ?? undefined} data-came-of={card.came ? card.id : undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && g.hold(true, Date.now())} onPointerLeave={() => g.hold(false, Date.now())} onFocus={(e) => e.target.matches(":focus-visible") && g.hold(true, Date.now())} onBlur={() => g.hold(false, Date.now())}
    >
      <Drawn {...card.props} />
    </div>
  );
}

/** What came of it (call-view.ts resultOf), and a part nobody scored in said as that. */
export function cameOf(g: Alone, a: Asked, v: CallView, now: number): ReturnType<typeof resultOf> {
  const st = g.standing(a, now);
  const was = resultOf(v, a.q.make, st, g.facts.sides, a.mine?.answer ?? null);
  // What happened as a sentence, and what you said beside it: "A touchdown before halftime. Not this time. You said No" reads as if there wasn't one.
  const why = whyWords(st.why, { snap: !paceWords(g.facts.league).began, who: ((n) => (n ? surnameOf(n) : null))(g.facts.people[st.who ?? ""]?.name), team: g.facts.sides.find((s) => s.id === v.team)?.short });
  const r = { ...was, what: why ?? (st.answer === "off" && g.off ? "The game was stopped" : was.what.replace(/^A touchdown/, "There was a touchdown")), how: was.how.replace(/^Not this time\. /, "") };
  const w = a.q.make.part;
  if (w?.asks?.kind !== "total" || w.asks.of || st.answer !== "no" || st.now !== 0) return r;
  return { ...r, what: w.to.kind !== "period" ? "Nobody scored" : w.to.period === 1 ? "No points in the 1st quarter" : w.to.period === 2 ? "No points by halftime" : `No points by the end of the ${ordinal(w.to.period)}` };
}

/** Yours was after the ball had been snapped on it, or play had begun again, which nobody's phone could know till ESPN had the play. */
export const snapped = (a: Asked, league: string) => `You answered after ${paceWords(league).began ? "play started again" : "the snap"}${a.mine?.bet ? `, so your ${a.mine.bet} came back` : ""}`;

/** When it'll be known, in words. */
const known = (g: Alone, a: Asked): string => knownWhen(a.q.make, g.plays);

/** What came of it in words, and which of them had it: under the table, which has shown the rest. */
function Came({ g, a, v, now }: { g: Alone; a: Asked; v: CallView; now: number }) {
  const r = cameOf(g, a, v, now);
  const won = r.right === true && !a.late;
  const bet = g.betOn(a, now);
  const call = g.calls(now, true)[g.saved.asked.indexOf(a)];
  const had = call.answers.filter((x) => !x.you && call.right?.includes(x.answer));
  const off = call.off || !!call.right?.includes("off");
  const names = had.map((x) => x.name);
  const few = names.length > 2 ? `${names.length} ${a.mine ? "others" : g.room ? "of you" : "of the bots"}` : names.join(" and ");
  const why = off && !!g.standing(a, now).why;
  const line = why ? backWords(bet?.bet) : off ? (bet?.bet ? `Your ${bet.bet} came back` : "") : had.length ? `${few} had it${won ? " too" : ""}` : !won ? "Nobody had it" : call.answers.length > 1 ? "Nobody else had it" : "";
  const own = off ? "" : a.late ? snapped(a, g.facts.league) : a.mine || !g.room ? "" : g.came2late(a, now) ? "Yours got here too late to count" : "You didn’t answer this one";
  const words = [r.what, line, own].filter(Boolean).join(". ");
  return why ? <b className="font-semibold text-plate-foreground">{words}</b> : <>{words}</>;
}

/** Several settled by the same play: one graphic, each on its line, and what they did for you together. */
function CameAll({ g, ids, now }: { g: Alone; ids: string[]; now: number }) {
  const all = ids.flatMap((id) => g.saved.asked.find((a) => a.q.id === id) ?? []);
  const calls = g.calls(now, true);
  const rows = all.map((a) => {
    const c = calls[g.saved.asked.indexOf(a)];
    const v = viewFor(g, a);
    const b = g.betOn(a, now);
    return { a, v, said: a.mine && !a.late ? label(v, a.mine.answer) : null, off: c.off, answer: label(v, c.right?.[0]), points: !b?.bet || c.off ? null : b.came === "won" ? b.win : -b.bet, yes: c.right && a.mine && !a.late ? c.right.includes(a.mine.answer) : null };
  });
  const sum = rows.reduce((n, r) => n + (r.points ?? 0), 0);
  const mine = rows.some((r) => r.points != null);
  return (
    <div role="status" data-came={!mine ? "off" : sum > 0 ? "won" : "lost"} data-came-of={ids.join(" ")} className="pb-3 pl-3 pr-5 pt-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <b className="type-head">{["Two", "Three", "Four", "Five"][ids.length - 2] ?? ids.length} settled at once</b>
        {mine && <b className={`type-num gl-26 ${sum > 0 ? "text-good" : "text-muted-foreground"}`}>{sum > 0 ? `+${sum}` : sum < 0 ? `−${-sum}` : "0"}</b>}
      </div>
      <ul className="mt-1">
        {rows.map((r) => (
          <li key={r.a.q.id} className="flex items-center gap-2.5 border-t border-[color-mix(in_oklab,var(--foreground)_14%,transparent)] py-2">
            <Mark v={r.v} sides={g.facts.sides} league={g.facts.league} size={28} />
            <span className="type-small min-w-0 flex-1">
              {shortOf(r.a, r.v, g.facts.sides)} <b className="font-bold">{r.off ? (g.standing(r.a, now).why ? "Called off" : "It counts for nobody") : r.answer}</b>
              {r.said && !r.off && <span className="block text-plate-muted">{r.yes ? "You called it" : `You said ${r.said}`}</span>}
            </span>
            {r.points != null && <b className={`type-num text-num-row flex-none ${r.points > 0 ? "text-good" : "text-muted-foreground"}`}>{r.points > 0 ? `+${r.points}` : `−${-r.points}`}</b>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Whose it is once you're in it: of a question between two, yours. */
const yours = (v: CallView, mine: string | null) => ((x) => (x?.person || x?.team ? { ...v, person: x.person ?? null, team: x.team ?? null } : v))(v.answers.find((a) => a.value === mine));

/** A question on one line, whose it is in it: "Corum to 80 by halftime?", "Cowboys score on this drive?", "13 points by the end of the 1st?". */
export function shortOf(a: Asked, v: CallView, sides: Side[]): string {
  const w = a.q.make.part;
  if (quickOf(w?.asks)) return v.short;
  const by = w ? byWords(w).replace("the end of the game", "the end").replace(/ quarter$/, "") : "";
  const side = sides.find((s) => s.id === v.team)?.short;
  if (w?.asks?.kind === "total") return w.asks.of ? `${a.q.make.ofName} to ${w.asks.to} ${by}?` : `${w.asks.to} points ${by}?`;
  if (w?.asks?.kind === "scores" && side) return w.to.kind === "unit" ? `${side} score on this drive?` : `${side} score again ${by}?`;
  return v.short;
}

/** One of yours still running: what you said, and how it's going. All of them are a tap away. */
function Riding({ g, a, more, now, by, onOpen }: { g: Alone; a: Asked; more: number; now: number; by?: Asker | null; onOpen: () => void }) {
  const v = viewFor(g, a);
  const st = g.standing(a, now);
  const bet = g.betOn(a, now);
  return (
    <RideRow
      id={a.q.id}
      mark={by?.faces?.(32) ?? <Mark v={yours(v, a.mine!.answer)} sides={g.facts.sides} league={g.facts.league} size={32} />}
      title={st.both || v.track || quickOf(a.q.make.part?.asks) ? v.title : shortOf(a, v, g.facts.sides)}
      climb={v.track || st.both ? <Climb v={v} s={st} league={g.facts.league} mine={a.mine!.answer} /> : undefined}
      when={waitWords(a.q.make, g.plays)}
      said={label(v, a.mine!.answer)}
      pays={bet?.bet ? `${bet.bet} wins ${bet.win}` : "Your answer"}
      more={more}
      onOpen={onOpen}
    />
  );
}


/** Said over the plays when there's something to say: who's playing, that you've been away, that nothing's coming in. */
function Note({ g, asked, day, trouble }: { g: Alone; asked: number; day: string; trouble: Trouble }) {
  const b = g.back;
  const text = trouble
    ? trouble === "signal"
      ? g.room && !g.late
        ? "No signal. What you tap counts if you’re back within ten seconds of it shutting."
        : g.room
        ? "No signal. Anything you tap in time still counts when it’s back."
        : "No signal. It picks up where the game is when you’re back, and what goes by costs nothing."
      : "The game’s plays aren’t coming through. It carries on when they do."
    : g.off
      ? "The game’s been called off. What was still open comes back to you."
      : b
        ? [b.landed ? `You’re back, and your answer${b.landed > 1 ? "s are" : "’s"} in.` : `You’re back.`, b.missed && g.room ? `You missed ${b.missed} while you were away, and it cost you nothing.` : b.missed ? `${b.missed} question${b.missed > 1 ? "s" : ""} went by, and cost you nothing.` : "", b.right + b.wrong ? `Of yours, ${b.right} came right${b.wrong ? ` and ${b.wrong} didn’t` : ""}: ${b.points >= 0 ? "+" : "−"}${Math.abs(b.points)}.` : ""].filter(Boolean).join(" ")
        : asked < 2 && !g.saved.asked.some((x) => x.told && x.mine)
          ? g.mode === "back"
            ? `${day} from the start, in about 20 minutes. It waits when you look away.`
            : "A question at every break. The bots answer too, by the odds."
          : null;
  if (!text) return null;
  return (
    <p role="status" data-note={trouble ?? (g.off ? "off" : b ? "back" : "in")} className="gl-fade flex flex-none items-center gap-3 border-b border-border px-4 py-3 text-row font-semibold leading-snug">
      {!trouble && !b && !g.off && <Pet id={COMPUTERS[0].id} size={26} />}
      <span className="min-w-0">{text}</span>
    </p>
  );
}

/** What's next, and played back, the way to it. (Live, when it comes is by your points: clockFor.) */
function Foot({ g, asked, now, trouble, onSkip }: { now: number; g: Alone; asked: number; trouble: Trouble; onSkip: () => void }) {
  const back = g.mode === "back";
  const phase = g.up?.phase;
  const last = g.plays[g.plays.length - 1];
  // As call-prompt.ts has it: nothing's asked in the last two and a half minutes, or in overtime. (Another sport says when its own are over.)
  const none = g.ended || (!isFootball(g.facts.league) ? g.next(now)?.k === "none" : !!last && (last.period > 4 || (last.period === 4 && (clockSecs(last.clock) ?? 0) < 150)));
  const text = phase === "ask" ? "Missing one costs nothing" : phase ? `Question ${asked}` : trouble && !g.ended ? (trouble === "signal" ? "Waiting for a signal" : "Waiting for the plays") : g.ended ? "That’s the game" : none ? "No more questions. The last ones settle at the end" : g.skipping ? "On to the next question" : back ? "Next question at a break" : "Missing one costs nothing";
  const act = phase === "ask" ? "Skip this one" : back && !phase && !g.ended && !g.skipping ? (none ? "Skip to the end" : "Skip to the next one") : null;
  return (
    <div data-foot className="relative z-20 flex min-h-[calc(56px+env(safe-area-inset-bottom,0px))] flex-none items-center justify-between gap-3 border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)] pl-4 pr-3">
      <span className="text-body-small font-semibold leading-snug text-muted-foreground">{text}</span>
      {act && (
        <button type="button" data-act={act} onClick={() => (phase === "ask" ? onSkip() : g.skip())} className="nd-press h-11 flex-none rounded-[3px] bg-secondary px-4 text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground">
          {act}
        </button>
      )}
    </div>
  );
}

/** What one of them's said tonight, once it's settled: which, what they said, and what it did. */
export function SaidBy({ g, id, now }: { g: Alone; id: string; now: number }) {
  return (
    <ul data-said-by={id}>
      {saidBy(g.calls(now), id).map((x) => {
        const a = g.saved.asked[x.i];
        const v = viewFor(g, a);
        return (
          <li key={x.i} className="flex items-baseline justify-between gap-3 py-1">
            <span className="type-small min-w-0 text-muted-foreground">
              {shortOf(a, v, g.facts.sides)} <b className="font-bold text-foreground">{label(v, x.answer)}</b>
            </span>
            <b className={`type-num text-num-row flex-none ${x.right ? "text-good" : "text-muted-foreground"}`}>{x.points > 0 ? `+${x.points}` : `−${-x.points}`}</b>
          </li>
        );
      })}
    </ul>
  );
}

/** How your answers have gone, for whoever wants it: by what was on them, and by what they were about. Shut till it's asked for. */
export function Record({ g, now }: { g: Alone; now: number }) {
  const r = recordOf(g.calls(now), g.saved.asked);
  if (r.stakes.reduce((n, t) => n + t.of, 0) < 2) return null;
  const table = (name: string, xs: Tally[]) => (
    <table className="w-full border-collapse">
      <caption className="type-small pb-1 pt-2.5 text-left text-muted-foreground">{name}</caption>
      <tbody>
        {xs.map((t) => (
          <tr key={t.name} className="border-t border-border">
            <th scope="row" className="type-row py-2 text-left font-semibold">
              {t.name}
            </th>
            <td className="type-small px-3 text-right tabular-nums text-muted-foreground">
              {t.right} of {t.of}
            </td>
            <td className={`type-num text-num-row w-14 text-right ${t.points > 0 ? "text-good" : "text-muted-foreground"}`}>{t.points > 0 ? `+${t.points}` : t.points < 0 ? `−${-t.points}` : "0"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  return (
    <details data-record className="group mt-2 rounded-[4px] bg-background px-3.5">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 focus-visible:outline-2 focus-visible:outline-foreground [&::-webkit-details-marker]:hidden">
        <b className="type-row">How your answers have gone</b>
        <ChevronRight className="size-4 flex-none text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden />
      </summary>
      <div className="pb-3">
        {table("By what you put on them", r.stakes)}
        {table("By what they were about", r.kinds)}
      </div>
    </details>
  );
}

/** Every question you've had, the newest first: what you said, and what it came to or how it stands. */
export function Yours({ g, now, bare = false }: { g: Alone; now: number; /** Under a heading that says so already. */ bare?: boolean }) {
  const list = [...g.saved.asked].reverse().filter((a) => a.mine);
  const { riding, open } = recordOf(g.calls(now), g.saved.asked);
  if (!list.length) return null;
  return (
    <section className={bare ? "" : "mt-6"} data-yours={list.length}>
      {!bare && <h3 className="type-section mb-1">Your questions</h3>}
      {riding > 0 && (
        <p data-riding-on={riding} className="type-small pb-1 text-muted-foreground">
          {riding} of your points on {open} still to be settled
        </p>
      )}
      {g.room && <Record g={g} now={now} />}
      <ul>
        {list.map((a) => {
          const v = viewFor(g, a);
          const st = g.standing(a, now);
          const done = a.told && !!st.answer;
          const r = done ? cameOf(g, a, v, now) : null;
          const bet = g.betOn(a, now);
          return (
            <li key={a.q.id} className="flex items-start gap-3 border-b border-border py-2.5 last:border-0">
              <Mark v={yours(v, a.mine!.answer)} sides={g.facts.sides} league={g.facts.league} size={32} />
              <span className="min-w-0 flex-1">
                <b className="type-row block">{a.q.text}</b>
                <span className="type-small block text-muted-foreground">
                  You said {label(v, a.mine!.answer)}{a.late ? ". " + snapped(a, g.facts.league) : ""}
                  {bet?.bet && a.q.odds?.[a.mine!.answer] ? (r?.right === false ? `, a ${a.q.odds[a.mine!.answer]}% chance. It would have won ${bet.win}` : `, a ${a.q.odds[a.mine!.answer]}% chance${r ? "" : `, to win ${bet.win}`}`) : ""}
                  {r ? `. ${r.what}` : ""}
                  {!r && !v.track && !st.both && !a.late ? `. We’ll know ${known(g, a)}` : ""}
                </span>
                {!r && !a.late && (v.track || st.both) && (
                  <span className="mt-1 block">
                    <Climb v={v} s={st} league={g.facts.league} mine={a.mine!.answer} />
                  </span>
                )}
              </span>
              <b className={`type-num gl-22 flex-none ${r?.right ? "text-good" : "text-muted-foreground"}`}>{!bet?.bet ? "" : !r ? <span className="type-small whitespace-nowrap font-semibold">{bet.bet} on it</span> : r.right == null ? "back" : r.right ? `+${netOf(bet)}` : `−${bet.bet}`}</b>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
