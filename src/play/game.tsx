"use client";

// Playing (docs/design-round/guests-shape.md; the drawn frames: now-replay, now-quiet, call, result, table): the built watch along's own parts, the
// field, a question with its two answers and the chips, the play log, and round them your points, what you've got riding, and what's next.
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import { winOf, type NightRow } from "../lib/sports/call-points";
import { resultOf, viewOf, type CallView } from "../lib/sports/call-view";
import { byWords, StartWord } from "../lib/sports/make-game";
import { ordinal, Sheet, Fields, Fit } from "./parts";
import { SpotStrip, type FieldState, type Side } from "../new/sports/live-strip";
import { Big, Climb, Mark, Pair, TimeLeft, Tray, kindOf } from "../new/sports/midgame/parts";
import { TeamMark } from "../new/sports/parts";
import { FootballLog } from "../new/sports/play-log";
import { clockSecs } from "../new/sports/play-words";
import { Chip, useChipMoves } from "../new/ui/chip";
import { useWakeLock } from "../new/ui/keep-awake";
import { netOf, YOU, type Alone, type Asked } from "./alone";
import type { Card } from "./board";
import { COMPUTERS, isBot } from "./computers";
import type { Me } from "./keep";
import { calledOf } from "./me";
import { Pet } from "./pet";
import { recordOf, saidBy, type Tally } from "./record";
import { LEAGUE } from "./sports";
import type { Trouble } from "./use-game";

/** What a game of it begins with, where the clock would be. */
const START = StartWord(LEAGUE);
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
  tile?: { key: string; body: ReactNode } | null;
  /** One line over the talk. */
  row?: ReactNode;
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
  useWakeLock(!g.finished, { maxMs: Infinity });
  const { sides } = g.facts;
  const [away, home] = sides;
  const plays = g.plays;
  const last = plays[plays.length - 1];
  const live = g.mode === "live";
  const table = g.table(now);
  const you = table.find((r) => r.you)!;
  const lead = table[0];
  const ranked = table.filter((r) => r.place != null).length;
  // A score comes up as the ball lands, never before it (the field says when).
  const score = field?.hold ?? last?.score ?? {};
  const [a, h] = [score[away.id] ?? 0, score[home.id] ?? 0];
  const up = g.up;
  const tile = up ? null : room?.tile;
  const riding = g.saved.asked.filter((x) => x.mine && !x.told && x !== g.current);
  const asked = g.saved.asked.filter((x) => x.seen).length;
  const where = !last ? START : last.period > 4 ? (last.period > 5 ? `OT ${last.period - 4}` : "OT") : ordinal(last.period);
  const between = last && /^end/.test(last.kind);
  return (
    <div data-watch-along data-play={up?.phase ?? "watch"} data-mode={g.mode} data-question={asked} data-reached={plays.length} className="dark absolute inset-0 flex flex-col overflow-hidden bg-[#0b0a10] text-foreground">
      <header className="grid grid-cols-[44px_1fr_auto] items-center gap-2 px-4 pt-[calc(10px+env(safe-area-inset-top,0px))]">
        <button type="button" data-leave aria-label="Leave the game" onClick={onLeave} className="nd-press grid size-11 place-items-center rounded-full bg-card focus-visible:outline-2 focus-visible:outline-foreground">
          <X className="size-5" aria-hidden />
        </button>
        <button type="button" disabled={!room?.onScore} onClick={room?.onScore} className="nd-press flex min-h-11 items-center gap-1.5 justify-self-start focus-visible:outline-2 focus-visible:outline-foreground" aria-label={`${away.short} ${a}, ${home.short} ${h}${room?.onScore ? ". The two teams side by side" : ""}`} data-score={`${a}-${h}`}>
          <TeamMark abbr={away.abbr} color={away.color} size="sm" />
          <b className={`type-num gl-30 w-8 text-center leading-none ${a >= h ? "" : "text-muted-foreground"}`}>{a}</b>
          <b className={`type-num gl-30 w-8 text-center leading-none ${h >= a ? "" : "text-muted-foreground"}`}>{h}</b>
          <TeamMark abbr={home.abbr} color={home.color} size="sm" />
        </button>
        <span className="text-right">
          <b className="type-caption gl-17 block leading-tight tabular-nums">{g.ended ? "Final" : last?.kind === "end-of-half" && last.period === 2 ? "Half" : between ? `End of ${where}` : last ? `${where} · ${last.clock ?? ""}` : where}</b>
          <small className="flex items-center justify-end gap-1.5 text-detail text-muted-foreground" data-signal={live || (room && trouble) ? (trouble ?? "live") : "back"}>
            {live && !g.ended && <i aria-hidden className={`size-2 rounded-full ${trouble ? "bg-edge" : "bg-live"}`} />}
            {trouble === "signal" && (live || room) && !g.ended ? "No signal" : !live ? "Replay" : g.ended ? "" : trouble ? "Waiting for plays" : (room?.behind ?? "Live")}
            {room?.code}
          </small>
        </span>
      </header>

      {room?.bar}
      {/* You: your points, your place, and the way to everything of yours. */}
      <div className="relative mx-4 mt-2 flex-none">
      {/* Your own points, in a room, are how your night's gone; the rest of the row's everybody's. */}
      {room?.onNight && <button type="button" data-your-night aria-label={`${you.bank} points. Your night`} onClick={room.onNight} className="absolute inset-y-0 left-0 z-10 w-[118px] rounded-l-[4px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground" />}
      <button type="button" data-you-bar onClick={() => (room ? room.onTable() : setOpen(true))} aria-label={`${you.bank} points${you.place ? `, ${ordinal(you.place)} of ${ranked}` : ""}. Points and your questions`} className="nd-press flex h-[52px] w-full items-center gap-2.5 rounded-[4px] bg-card px-3 text-left focus-visible:outline-2 focus-visible:outline-foreground">
        <span className="rounded-[3px] outline-2 outline-offset-1 outline-foreground">
          <Pet id={YOU} size={28} />
        </span>
        <Chip size={16} />
        <b key={you.bank} data-bank={you.bank ?? 0} className="type-num gl-26 gl-roll leading-none">
          {you.bank}
        </b>
        <span data-place={you.place ?? ""} className={`flex-none whitespace-nowrap text-row ${you.place === 1 ? "font-extrabold" : "font-semibold text-muted-foreground"}`}>{you.place ? `${ordinal(you.place)} of ${ranked}` : room && room.of > 1 ? `points, ${room.of} playing` : "points"}</span>
        <span className="flex min-w-0 flex-1 items-center justify-end gap-2 text-body-small font-semibold text-muted-foreground">
          {lead.place && !lead.you && (
            <>
              <Pet id={lead.who} size={22} />
              <span className="flex min-w-0 gap-1">
                {/* A narrow phone has their face and their points: "B…" is nobody. */}
                <span className="min-w-0 truncate max-[374px]:sr-only">{lead.name}</span>
                <span className="flex-none">{lead.bank}</span>
              </span>
            </>
          )}
        </span>
        <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
      </button>
      </div>

      {/* Read out in its turn: the question, then its answers (the pair's own labels), then the chips. */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mt-1.5 flex-none [&>section]:mt-0">
          <SpotStrip sides={sides} plays={plays} lines={{}} people={g.facts.people} onField={setField} rest={{ sport: "football", words: START }} />
        </div>
        <div className="relative mt-1 flex min-h-0 flex-1 flex-col border-t border-border">
          <div data-mid-place className="pointer-events-none absolute inset-x-0 top-px z-10 overflow-hidden pb-10 pl-3">
            {up && g.current ? (
              <Plate key={`${up.key}:${up.phase === "result"}`} onTall={setTall}>
                {up.phase === "result" ? up.also?.length ? <CameAll g={g} ids={[up.key, ...up.also]} now={now} /> : <Came g={g} a={g.current} now={now} /> : <Question g={g} a={g.current} now={now} first={asked <= 2} numbers={room?.asks?.(g.current)} />}
              </Plate>
            ) : (
              tile && (
                <Plate key={tile.key} onTall={setTall}>
                  {tile.body}
                </Plate>
              )
            )}
          </div>
          <div className="flex min-h-0 flex-1 flex-col transition-[padding] duration-200 motion-reduce:transition-none" style={{ paddingTop: up || tile ? tall + 14 : 0 }}>
            {(!room || trouble || g.back || g.off) && <Note g={g} asked={asked} day={day} trouble={trouble} />}
            {/* The room's own graphic goes over it: nothing's riding on that, and the talk has the height. */}
            {riding.length > 0 && !tile && <Riding g={g} a={riding[riding.length - 1]} more={riding.length - 1} now={now} onOpen={() => setOpen(true)} />}
            {room?.row}
            {(room && <LandingContext value={(field?.hold && last?.id) || null}>{room.column}</LandingContext>) ?? (
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none]" tabIndex={0} role="region" aria-label="The plays, newest first">
                {plays.length > 0 && <FootballLog plays={plays} sides={sides} league={LEAGUE} scoresOnly={false} live={live && !g.ended} />}
              </div>
            )}
          </div>
          {room?.card}
        </div>
      </div>
      {room ? room.foot : <Foot g={g} asked={asked} trouble={trouble} />}
      <Sheet open={open} onClose={() => setOpen(false)} title={room ? "Your questions" : "Points"} line={room ? undefined : "Everyone began with 200"}>
        {!room && <Table rows={table} me={me} />}
        <Yours g={g} now={now} bare={!!room} />
      </Sheet>
    </div>
  );
}

/** The graphic a question's on, from behind the field (sports/midgame/midgame.tsx Plate: its own move and shape). */
function Plate({ onTall, children }: { onTall: (px: number) => void; children: ReactNode }) {
  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el) return;
      const ro = new ResizeObserver(() => onTall(el.offsetHeight));
      ro.observe(el);
      return () => ro.disconnect();
    },
    [onTall]
  );
  return (
    <div ref={ref} className="pointer-events-auto relative motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both]" style={{ width: "min(350px, calc(100% - 12px))", filter: "drop-shadow(0 10px 18px rgba(0,0,0,.5))" }}>
      <div className="relative bg-plate text-plate-foreground" style={{ clipPath: SLANT }}>
        {children}
      </div>
    </div>
  );
}

/** Past this many answers a face each is a wall: they're counted. */
export const FEW = 12;
/** Everyone's answer at once, on every phone as it shuts: the line between the two goes to where the room split. */
export function Split({ v, answers, mine }: { v: CallView; answers: { answer: string }[]; mine: string | null }) {
  const n = v.answers.map((x) => answers.filter((y) => y.answer === x.value).length);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setOpen(true), 180);
    return () => clearTimeout(id);
  }, []);
  // Never so thin its own word goes.
  const at = (open ? Math.max(0.27, Math.min(0.73, n[0] / Math.max(1, n[0] + n[1]))) : 0.5) * 100;
  return (
    <span className="relative block h-[66px]" data-split={n.join("-")} role="img" aria-label={v.answers.map((x, i) => `${n[i]} said ${x.label}`).join(", ")}>
      {v.answers.map((x, i) => {
        const on = mine === x.value;
        const clip = i ? `polygon(calc(${at}% + 6px) 0, 100% 0, 100% 100%, calc(${at}% - 2px) 100%)` : `polygon(0 0, calc(${at}% + 2px) 0, calc(${at}% - 6px) 100%, 0 100%)`;
        return (
          <span key={x.value} className={`gl-seam absolute inset-0 block ${on ? "bg-[color-mix(in_oklab,var(--foreground)_24%,var(--plate))]" : "bg-[color-mix(in_oklab,var(--foreground)_9%,var(--plate))]"}`} style={{ clipPath: clip, boxShadow: on ? "inset 0 2px 0 var(--foreground)" : undefined }}>
            <span className={`absolute inset-y-0 flex flex-col justify-center ${i ? "right-3 items-end" : "left-3"}`}>
              <b className="type-num gl-26 gl-roll leading-none">{n[i]}</b>
              <span className="type-small mt-1 font-bold">{on ? `${x.label}, with you` : x.label}</span>
            </span>
          </span>
        );
      })}
    </span>
  );
}

function Question({ g, a, now, first, numbers }: { /** In a room, for whoever wants them. */ numbers?: { button: ReactNode; body: ReactNode }; g: Alone; a: Asked; now: number; first: boolean }) {
  const v = useMemo(() => viewFor(g, a), [g, a]);
  const { sides } = g.facts;
  const phase = g.up!.phase;
  const closed = phase === "closed";
  const mine = a.mine?.answer ?? null;
  const left = g.left(now);
  const bet = a.mine ? a.mine.bet : g.stake(now);
  useChipMoves(mine, bet);
  const call = closed ? g.calls(now)[g.saved.asked.indexOf(a)] : null;
  const said = closed
    ? call!.answers.map((x) => ({ who: x.who, name: x.name, userId: x.who, you: x.you, bot: !x.you && isBot(x.who), answer: x.answer, bet: x.bet }))
    : mine
      ? [{ who: YOU, name: "You", userId: YOU, you: true, bot: false, answer: mine, bet }]
      : [];
  const waiting = g.thinking(now).map((w) => w.name);
  const wins = mine ? winOf(bet, a.q.odds?.[mine] ?? 50) : 0;
  return (
    <div data-ask={a.q.id} data-phase={phase} className="pb-3 pl-3 pr-5 pt-2.5" onPointerEnter={(e) => e.pointerType === "mouse" && g.hold(true, Date.now())} onPointerLeave={() => g.hold(false, Date.now())} onFocus={(e) => e.target.matches(":focus-visible") && g.hold(true, Date.now())} onBlur={() => g.hold(false, Date.now())}>
      <div className="mb-2.5 flex items-start gap-2.5">
        <Mark v={v} sides={sides} league={LEAGUE} />
        <span className="min-w-0 flex-1" aria-live="polite">
          <span className="type-small block font-semibold text-plate-muted">{v.lead}</span>
          <b className="type-head mt-0.5 block text-balance font-bold">
            <Big text={v.ask} n={v.track?.to} />
          </b>
        </span>
        {!closed && numbers?.button}
      </div>
      {!closed && numbers?.body}
      {closed && said.length > FEW ? <Split v={v} answers={call!.answers} mine={mine} /> : <Pair v={v} odds={a.q.odds} bet={bet} sides={sides} league={LEAGUE} mine={mine} said={said} onAnswer={closed ? undefined : (x) => g.choose(x, Date.now())} />}
      <div className="-mb-2 mt-1 flex h-11 items-center gap-2.5">
        {!closed && left > 0 && <Tray bet={bet} left={left} onSize={(n) => g.size(n, Date.now())} placed={mine != null} />}
        <small className="type-small min-w-0 text-muted-foreground">
          {closed ? `${g.dark ? "Closed" : g.room ? `${call!.answers.length} of ${g.others(now).length + 1} answered` : "The bots are in"}. ${mine && bet ? `If you’re right, you win ${wins}. ` : ""}We’ll know ${known(a)}` : mine ? (g.dark ? (g.late ? "No signal. It’ll count" : "No signal. It counts if you’re back ten seconds after it shuts") : waiting.length > 0 && waiting.length < 3 ? `Waiting for ${waiting.join(" and ")}` : "You can still change it") : left <= 0 ? (g.saved.asked.some((x) => x.mine?.bet && !x.told) ? "All your points are on others. This still counts" : "Out of points. This still counts") : first ? `${bet} of your ${left} points on it. Wrong, they’re gone` : left < 100 ? `${left} left to put on one` : "Skip it, and it costs nothing"}
        </small>
      </div>
      {!closed && <TimeLeft key={g.up!.since} ms={g.up!.ms} held={g.held} />}
    </div>
  );
}

/** What came of it (call-view.ts resultOf), and a part nobody scored in said as that. */
export function cameOf(g: Alone, a: Asked, v: CallView, now: number): ReturnType<typeof resultOf> {
  const st = g.standing(a, now);
  const was = resultOf(v, a.q.make, st, g.facts.sides, a.mine?.answer ?? null);
  // What happened as a sentence, and what you said beside it: "A touchdown before halftime. Not this time. You said No" reads as if there wasn't one.
  const r = { ...was, what: was.what.replace(/^A touchdown/, "There was a touchdown"), how: was.how.replace(/^Not this time\. /, "") };
  const w = a.q.make.part;
  if (w?.asks?.kind !== "total" || w.asks.of || st.answer !== "no" || st.now !== 0) return r;
  return { ...r, what: w.to.kind !== "period" ? "Nobody scored" : w.to.period === 1 ? "No points in the 1st quarter" : w.to.period === 2 ? "No points by halftime" : `No points by the end of the ${ordinal(w.to.period)}` };
}

/** When it'll be known, in words. */
function known(a: Asked): string {
  const to = a.q.make.part?.to;
  return to?.kind === "unit" ? "when this drive ends" : to?.kind === "period" ? (to.period === 2 ? "by halftime" : `by the end of the ${ordinal(to.period)}`) : a.q.make.call === "next" ? "when someone scores" : "by the end";
}

/** What came of it, what it did for you, and which of them had it. */
function Came({ g, a, now }: { g: Alone; a: Asked; now: number }) {
  const v = useMemo(() => viewFor(g, a), [g, a]);
  const r = cameOf(g, a, v, now);
  const won = r.right === true;
  const bet = g.betOn(a, now);
  const call = g.calls(now)[g.saved.asked.indexOf(a)];
  const had = call.answers.filter((x) => !x.you && call.right?.includes(x.answer));
  const off = call.off || !!call.right?.includes("off");
  const names = had.map((x) => x.name);
  const few = names.length > 2 ? `${names.length} ${a.mine ? "others" : "of you"}` : names.join(" and ");
  const theirs = off ? `${r.how}. ${bet?.bet ? `Your ${bet.bet} came back` : "It counts for nobody"}` : had.length ? `${few} had it${won ? " too" : ""}` : !won ? "Nobody had it" : call.answers.length > 1 ? "Nobody else had it" : "";
  const line = g.room ? theirs : r.right == null ? `${r.how}. Your ${bet?.bet ? bet.bet : "points"} came back` : had.length ? `${had.length > 2 ? `${had.length} of the bots` : had.map((x) => x.name).join(" and ")} had it${won ? " too" : ""}` : won ? "None of the bots had it" : "Nobody had it";
  return (
    <div role="status" data-came={r.right == null ? "off" : won ? "won" : "lost"} data-came-of={a.q.id} className="pb-3 pl-3 pr-5 pt-2.5">
      <div className="mb-2 flex items-start gap-2.5">
        <Mark v={v} sides={g.facts.sides} league={LEAGUE} />
        <span className="min-w-0 flex-1">
          <b className="type-head block text-balance">{r.what}</b>
          <span className={`type-small mt-0.5 block ${won ? "font-bold text-good" : "text-muted-foreground"}`}>{r.right == null ? (g.room && !a.mine ? (g.came2late(a, now) ? "Yours got here too late to count" : "You didn’t answer this one") : "") : r.how}</span>
        </span>
        {!!bet?.bet && (
          <span className="flex flex-none items-center gap-1.5">
            <Chip n={bet.bet} kind={kindOf(bet.bet)} size={26} className={won || r.right == null ? "" : "grayscale"} />
            {r.right != null && <b className={`type-num gl-26 ${won ? "text-good" : "text-muted-foreground"}`}>{won ? `+${bet.win}` : `−${bet.bet}`}</b>}
          </span>
        )}
      </div>
      <span className="flex items-center gap-2">
        {had.length > 0 && !off && (g.room || r.right != null) && (
          <span className="flex flex-none gap-0.5">
            {had.slice(0, 6).map((x) => (
              <Pet key={x.who} id={x.who} size={20} />
            ))}
          </span>
        )}
        <small className="type-small text-muted-foreground">{line}</small>
      </span>
    </div>
  );
}

/** Several settled by the same play: one graphic, each on its line, and what they did for you together. */
function CameAll({ g, ids, now }: { g: Alone; ids: string[]; now: number }) {
  const all = ids.flatMap((id) => g.saved.asked.find((a) => a.q.id === id) ?? []);
  const calls = g.calls(now);
  const rows = all.map((a) => {
    const c = calls[g.saved.asked.indexOf(a)];
    const v = viewFor(g, a);
    const b = g.betOn(a, now);
    return { a, v, said: a.mine ? label(v, a.mine.answer) : null, off: c.off, answer: label(v, c.right?.[0]), points: !b?.bet || c.off ? null : b.came === "won" ? b.win : -b.bet, yes: c.right && a.mine ? c.right.includes(a.mine.answer) : null };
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
          <li key={r.a.q.id} className="flex items-baseline justify-between gap-3 border-t border-[color-mix(in_oklab,var(--foreground)_14%,transparent)] py-1.5">
            <span className="type-small min-w-0">
              {shortOf(r.a, r.v, g.facts.sides)} <b className="font-bold">{r.off ? "It counts for nobody" : r.answer}</b>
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
  const by = w ? byWords(w).replace("the end of the game", "the end").replace(/ quarter$/, "") : "";
  const side = sides.find((s) => s.id === v.team)?.short;
  if (w?.asks?.kind === "total") return w.asks.of ? `${a.q.make.ofName} to ${w.asks.to} ${by}?` : `${w.asks.to} points ${by}?`;
  if (w?.asks?.kind === "scores" && side) return w.to.kind === "unit" ? `${side} score on this drive?` : `${side} score again ${by}?`;
  return v.short;
}

/** The newest of yours still running: what you said, and how it's going. The rest are a tap away. */
function Riding({ g, a, more, now, onOpen }: { g: Alone; a: Asked; more: number; now: number; onOpen: () => void }) {
  const v = useMemo(() => viewFor(g, a), [g, a]);
  const st = g.standing(a, now);
  const counts = !!v.track || !!st.both;
  return (
    <button type="button" data-riding={a.q.id} onClick={onOpen} className="nd-press flex min-h-[60px] w-full flex-none items-center gap-3 border-b border-border px-4 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground">
      <Mark v={yours(v, a.mine!.answer)} sides={g.facts.sides} league={LEAGUE} size={32} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-2">
          <b className="type-small font-semibold">{st.both ? v.title : shortOf(a, v, g.facts.sides)}</b>
          <span className="type-small flex-none text-muted-foreground">
            You said <b className="font-bold text-foreground">{label(v, a.mine!.answer)}</b>
          </span>
        </span>
        {counts ? (
          <span className="mt-1 block">
            <Climb v={v} s={st} league={LEAGUE} mine={a.mine!.answer} />
          </span>
        ) : (
          <span className="type-small block text-muted-foreground">We’ll know {known(a)}</span>
        )}
      </span>
      {more > 0 ? <span className="type-small flex-none text-muted-foreground">{more} more</span> : <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
    </button>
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

/** What's next, and played back, the way to it. */
function Foot({ g, asked, trouble }: { g: Alone; asked: number; trouble: Trouble }) {
  const back = g.mode === "back";
  const phase = g.up?.phase;
  const last = g.plays[g.plays.length - 1];
  // As call-prompt.ts has it: nothing's asked in the last two and a half minutes, or in overtime.
  const none = g.ended || (!!last && (last.period > 4 || (last.period === 4 && (clockSecs(last.clock) ?? 0) < 150)));
  const text = phase === "ask" ? "Missing one costs nothing" : phase ? `Question ${asked}` : trouble && !g.ended ? (trouble === "signal" ? "Waiting for a signal" : "Waiting for the plays") : g.ended ? "That’s the game" : none ? "No more questions. The last ones settle at the end" : g.skipping ? "On to the next question" : "Next question at a break";
  const act = phase === "ask" ? "Skip this one" : back && !phase && !g.ended && !g.skipping ? (none ? "Skip to the end" : "Skip to the next one") : null;
  return (
    <div data-foot className="relative z-20 flex min-h-[calc(56px+env(safe-area-inset-bottom,0px))] flex-none items-center justify-between gap-3 border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)] pl-4 pr-3">
      <span className="text-body-small font-semibold leading-snug text-muted-foreground">{text}</span>
      {act && (
        <button type="button" data-act={act} onClick={() => (phase === "ask" ? g.pass(Date.now()) : g.skip())} className="nd-press h-11 flex-none rounded-[3px] bg-secondary px-4 text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground">
          {act}
        </button>
      )}
    </div>
  );
}

/** Everyone's points: you by the name you gave, the computers by theirs with a robot at their corner. `moved`: places since the last one settled;
 *  `who`: a tap on somebody has what they've said. */
/** Past this many it's the front of it, and you with whoever's either side of you: the rest are a tap away, and what's under it isn't ninety rows down. */
const LONG = 12;
const FRONT = 5;
/** Which rows of a long table are shown, in order. */
export const frontOf = (n: number, you: number): number[] => [...new Set([...Array(FRONT).keys(), you - 1, you, you + 1])].filter((i) => i >= 0 && i < n).sort((a, b) => a - b);
export function Table({ rows, me, room = false, notes, moved, who }: { rows: NightRow[]; me: Me | null; /** People, not computers. */ room?: boolean; /** Said beside a name: gone, left, or only watching. */ notes?: ReadonlyMap<string, string>; moved?: ReadonlyMap<string, number>; who?: (id: string) => ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  const [whole, setWhole] = useState(false);
  const at = rows.findIndex((r) => r.you);
  const front = rows.length > LONG && !whole ? frontOf(rows.length, at) : null;
  const over = rows.slice(0, Math.max(0, at)).reverse().find((r) => r.place != null && rows[at].place != null && r.bank! > rows[at].bank!);
  return (
    <>
      <ol className="-mx-4" data-table={rows.length}>
        {(front ?? [...rows.keys()]).map((i, k) => {
          const r = rows[i];
          const skipped = !!front && k > 0 && front[k - 1] !== i - 1;
          const by = moved?.get(r.who) ?? 0;
          const tap = !!who && r.of > 0;
          const line = (
            <>
              <span className={`type-num flex-none text-num-row text-muted-foreground ${rows.length > 99 ? "w-7" : "w-5"}`}>{r.place ?? ""}</span>
              <span className={notes?.has(r.who) ? "opacity-45 grayscale" : ""}>
                <Pet id={r.who} size={26} />
              </span>
              <b className={`type-row min-w-0 flex-1 truncate ${r.you ? "font-extrabold" : ""}`}>
                {r.you ? calledOf(me) : r.name}
                <span className="type-small ml-2 font-normal text-muted-foreground max-[359px]:hidden">{r.you ? "you" : isBot(r.who) ? "bot" : notes?.get(r.who)}</span>
                {by !== 0 && (
                  <span data-moved={by} className="type-small ml-2 whitespace-nowrap font-semibold text-muted-foreground" aria-label={`${by > 0 ? "up" : "down"} ${Math.abs(by)}`}>
                    {by > 0 ? "↑" : "↓"}
                    {Math.abs(by)}
                  </span>
                )}
              </b>
              <small className="type-small flex-none tabular-nums text-muted-foreground">{r.of ? `${r.right} of ${r.of} right` : ""}</small>
              <b className={`type-num gl-22 w-11 flex-none text-right leading-none ${r.place === 1 || r.you ? "" : "text-muted-foreground"}`}>{notes?.get(r.who) === "removed" ? "" : r.bank}</b>
            </>
          );
          const row = "flex min-h-11 w-full items-center gap-3 px-4 text-left";
          return (
            <li key={r.who} data-row={r.name} className={`${r.you ? "chosen" : ""} ${skipped ? "mt-3" : ""}`}>
              {tap ? (
                <button type="button" aria-expanded={open === r.who} onClick={() => setOpen(open === r.who ? null : r.who)} className={`nd-press focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${row}`}>
                  {line}
                </button>
              ) : (
                <span className={row}>{line}</span>
              )}
              {r.you && over && (
                <span data-gap={over.bank! - r.bank!} className="type-small block pb-2.5 pl-[73px] pr-4 text-muted-foreground">
                  {over.bank! - r.bank!} behind {over.name}
                </span>
              )}
              {open === r.who && who && <div className="pb-2.5 pl-[73px] pr-4">{who(r.who)}</div>}
            </li>
          );
        })}
      </ol>
      {front && (
        <button type="button" data-whole-table onClick={() => setWhole(true)} className="nd-press mt-2 h-11 w-full rounded-[3px] bg-background text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground">
          All {rows.length}
        </button>
      )}
    </>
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
              <Mark v={yours(v, a.mine!.answer)} sides={g.facts.sides} league={LEAGUE} size={32} />
              <span className="min-w-0 flex-1">
                <b className="type-row block">{a.q.text}</b>
                <span className="type-small block text-muted-foreground">
                  You said {label(v, a.mine!.answer)}
                  {bet?.bet && a.q.odds?.[a.mine!.answer] ? (r?.right === false ? `, a ${a.q.odds[a.mine!.answer]}% chance. It would have won ${bet.win}` : `, a ${a.q.odds[a.mine!.answer]}% chance${r ? "" : `, to win ${bet.win}`}`) : ""}
                  {r ? `. ${r.what}` : ""}
                  {!r && !v.track && !st.both ? `. We’ll know ${known(a)}` : ""}
                </span>
                {!r && (v.track || st.both) && (
                  <span className="mt-1 block">
                    <Climb v={v} s={st} league={LEAGUE} mine={a.mine!.answer} />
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
