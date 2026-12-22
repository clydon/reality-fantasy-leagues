"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { useCurrentCouch, useHome } from "@/new/data";
import { Avatar } from "@/new/ui/bars";
import { FilterSwitch } from "@/new/ui/live-chat";
import { useLiveGame, useSides } from "@/new/sports/live-view";
import { playMoment } from "@/lib/sports/clock";
import type { ProjectedPlayer } from "@/lib/sports/projections";
import type { Side } from "@/new/sports/live-strip";
import { driveChances, pays } from "./chances";
import { questionsOf, standing, type Kind, type Question, type Standing } from "./questions";
import { Away, Climb, Mark, Pair, resultWords, type Said, type Who } from "./parts";

// Dev only: the mid-game calls' three looks over the real sports watch along (docs/design-round/midgame-calls.md). The live view is the
// app's own, untouched: this reads the moment it's at, asks the lab's question maker what would be asked by then, and draws each look into
// the live view's own places (portals): A, the lower third, under the field; B, in the chat; C, the strip's row.
//
//   ?look=third|chat|strip  &kind=player (the question; the last one by default)  &phase=auto|ask|said|watch|settled|put|none
//   &mine=yes|no|<team id>  &solo=1 (Ada and Max beside you, no couch)  &invite=0|1|2  &person=1  &tally=1  &off=1

const LIFE_MS = 25_000;
/** Yours, still to change: the others' answers wait till it's set, so nobody switches after seeing them. */
const MINE_MS = 2_200;
const SAID_MS = 1_900;
const EASE = "cubic-bezier(.16,1,.3,1)";
type Phase = "wait" | "ask" | "mine" | "said" | "watch" | "settled" | "put" | "none";
type Look = "third" | "chat" | "strip";

/** What the others said, for the story: fixed, by the question's kind (they're mocks' people). */
const OTHERS: Record<Kind, [string, string, string]> = {
  drive: ["yes", "yes", "no"],
  player: ["no", "yes", "no"],
  next: ["0", "1", "0"],
  half: ["1", "1", "0"],
  points: ["no", "no", "yes"],
  touchdown: ["no", "yes", "yes"],
  again: ["yes", "yes", "no"],
};

/** An element of the live view, once it's there, and its box as it moves. */
function usePlace(sel: string): { el: HTMLElement | null; box: DOMRect | null } {
  const [at, setAt] = useState<{ el: HTMLElement | null; box: DOMRect | null }>({ el: null, box: null });
  useEffect(() => {
    const read = () => {
      const el = document.querySelector<HTMLElement>(sel);
      const box = el?.getBoundingClientRect() ?? null;
      setAt((was) => (was.el === el && was.box?.top === box?.top && was.box?.bottom === box?.bottom && was.box?.left === box?.left && was.box?.width === box?.width ? was : { el, box }));
    };
    read();
    const t = window.setInterval(read, 120);
    return () => window.clearInterval(t);
  }, [sel]);
  return at;
}
const useMoment = () => {
  const [m, setM] = useState<number | null>(null);
  useEffect(() => {
    const read = () => {
      const v = Number(document.querySelector("[data-sport-moment]")?.getAttribute("data-sport-moment"));
      setM(Number.isFinite(v) && v > 0 ? v : null);
    };
    read();
    const t = window.setInterval(read, 250);
    return () => window.clearInterval(t);
  }, []);
  return m;
};

export function MidgameLab() {
  const params = useSearchParams();
  const league = params.get("league");
  const event = params.get("event");
  return league && event ? <Lab key={`${event}:${params.toString()}`} league={league} event={event} params={params} /> : null;
}

function Lab({ league, event, params }: { league: string; event: string; params: URLSearchParams }) {
  const look = (params.get("look") ?? "third") as Look;
  const game = useLiveGame(league, event);
  const sides = useSides(league, game) as Side[];
  const m = useMoment();
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  const me = home?.user.id ?? null;
  const solo = params.get("solo") === "1";
  const [projections, setProjections] = useState<ProjectedPlayer[] | null>(null);
  const key = sides.map((s) => `${s.id}:${s.abbr}`).join(",");
  useEffect(() => {
    if (!key) return;
    fetch(`/midgame-lab/data?sides=${encodeURIComponent(key)}`).then((r) => r.json()).then((j) => setProjections(j.projections)).catch(() => setProjections([]));
  }, [key]);
  const people = game?.people;
  const all = game?.plays;
  const count = all?.length ?? 0;
  const seen = useMemo(() => (all ?? []).filter((p) => !p.final && m != null && (playMoment(p) ?? Infinity) <= m), [all, m, count]); // eslint-disable-line react-hooks/exhaustive-deps -- the game's plays grow in place
  const total = game?.lineAtStart?.overUnder ?? game?.line?.overUnder ?? 48.5;
  const over = !!game?.final && !!all && seen.length > 0 && seen.length >= all.filter((p) => !p.final).length;
  const questions = useMemo(
    () => (projections && people && sides.length === 2 ? questionsOf({ plays: seen, sides, total, projections, people: Object.entries(people).map(([id, p]) => ({ id, name: p.name, team: p.team })) }) : []),
    [seen, sides, total, projections, people]
  );
  const want = params.get("kind");
  const q = (want ? [...questions].reverse().find((x) => x.kind === want) : questions[questions.length - 1]) ?? null;
  const mates: Who[] = solo
    ? [{ id: "bot:ada", name: "Ada", bot: true }, { id: "bot:max", name: "Max", bot: true }]
    : (couch?.members ?? []).filter((x) => x.userId !== me).map((x) => ({ id: x.userId, name: x.name }));
  if (!game || !q || !me || !sides.length) return null;
  const you: Who = { id: me, name: home?.user.name ?? "You", you: true };
  const val = (qq: Question, raw: string) => (raw === "0" || raw === "1" ? qq.answers[Number(raw)].value : raw);
  const othersOf = (qq: Question): Said => mates.map((who, i) => ({ who, answer: val(qq, OTHERS[qq.kind][i % 3]) }));
  if (params.get("tally") === "1") return <Tally open0={params.get("open") === "1"} questions={questions} seen={seen} sides={sides} league={league} you={you} othersOf={othersOf} over={over} />;
  if (params.get("off") === "1") return <OffSwitch />;
  return <Ask key={q.id} look={look} q={q} s={standing(q, seen, sides, over)} sides={sides} league={league} you={you} others={othersOf(q)} params={params} />;
}

interface LookProps {
  q: Question;
  s: Standing;
  sides: Side[];
  league: string;
  phase: Phase;
  mine: string | null;
  said: Said;
  /** Someone's in already, before you are: their name, never their answer. */
  ahead: string | null;
  onAnswer: (v: string) => void;
  onAway: () => void;
  hold: (on: boolean) => void;
  held: boolean;
}

function Ask({ look, q, s, sides, league, you, others, params }: { look: Look; q: Question; s: Standing; sides: Side[]; league: string; you: Who; others: Said; params: URLSearchParams }) {
  const start = (params.get("phase") ?? "ask") as Phase | "auto";
  const [phase, setPhase] = useState<Phase>(start === "auto" ? "wait" : start);
  const [mine, setMine] = useState<string | null>(params.get("mine") || null);
  const [held, hold] = useState(false);
  // Under 280 px of chat (a small phone, the split drawn down) the plate would be most of it: the row asks instead.
  const { box: chat } = usePlace("[data-sport-chat]");
  const short = !!chat && chat.height < 280;
  // It comes 8 seconds after the play that made the break, so what happened is seen first (the film starts closer).
  useEffect(() => {
    if (start !== "auto") return;
    const t = window.setTimeout(() => setPhase("ask"), Number(params.get("delay") ?? 900));
    return () => window.clearTimeout(t);
  }, [start, params]);
  // Its time: gone by itself, held while a finger or focus is on it.
  useEffect(() => {
    if (phase !== "ask" || held) return;
    const t = window.setTimeout(() => setPhase("none"), LIFE_MS);
    return () => window.clearTimeout(t);
  }, [phase, held]);
  useEffect(() => {
    if (phase !== "mine" || start === "mine") return;
    const t = window.setTimeout(() => setPhase("said"), MINE_MS);
    return () => window.clearTimeout(t);
  }, [phase, start, mine]);
  useEffect(() => {
    if (phase !== "said" || start === "said") return;
    const t = window.setTimeout(() => setPhase("watch"), SAID_MS);
    return () => window.clearTimeout(t);
  }, [phase, start]);
  // Your clock running (the film): the play that decides it brings the graphic back, for four seconds and a half.
  const running = params.get("run") === "1";
  useEffect(() => {
    if (!running) return;
    if (phase === "watch" && s.answer) {
      const t = window.setTimeout(() => setPhase("settled"), 1600);
      return () => window.clearTimeout(t);
    }
    if (phase === "settled") {
      const t = window.setTimeout(() => setPhase("none"), 4500);
      return () => window.clearTimeout(t);
    }
  }, [running, phase, s.answer]);
  useEffect(() => {
    if (phase !== "put" || start === "put") return;
    const t = window.setTimeout(() => setPhase("none"), 4000);
    return () => window.clearTimeout(t);
  }, [phase, start]);
  const props: LookProps = {
    q,
    s,
    sides,
    league,
    phase,
    mine,
    said: mine ? [{ who: you, answer: mine }, ...(phase === "mine" ? [] : others)] : [],
    ahead: params.get("ahead"),
    onAnswer: (v) => {
      setMine(v);
      setPhase("mine");
    },
    onAway: () => setPhase("put"),
    hold,
    held,
  };
  if (params.get("person") === "1") return <PersonThird {...props} by={others[0]?.who ?? you} />;
  if (params.get("later") === "1") return <LaterThird {...props} />;
  if (params.get("invite")) return <InviteThird {...props} step={Number(params.get("invite"))} you={you} mates={others.map((x) => x.who)} />;
  if (short && look === "third") return <InStrip {...props} />;
  return look === "chat" ? <InChat {...props} /> : look === "strip" ? <InStrip {...props} /> : <Third {...props} />;
}

// ---- A: the lower third ----

const SLANT = "polygon(0 0,100% 0,calc(100% - 12px) 100%,0 100%)";

/** The plate's place: hung from the seam, over the chat's oldest lines, clipped at the seam so it comes out from behind the field. */
function Hang({ children, shown, wide = 350, label }: { children: React.ReactNode; shown: boolean; wide?: number; label: string }) {
  const { box } = usePlace("[data-live-split]");
  const { el: layer } = usePlace("[data-watch-along]");
  // Mounted a moment before it moves, and kept while it goes.
  const [up, setUp] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setUp(shown), 30);
    return () => window.clearTimeout(t);
  }, [shown]);
  if (!box || !layer) return null;
  return createPortal(
    <section aria-label={label} role="status" aria-live="polite" className="pointer-events-none fixed z-10 overflow-hidden pb-10 pl-3" style={{ top: Math.round((box.top + box.bottom) / 2) + 1, left: box.left, width: box.width }}>
      <div
        data-mid-plate
        className={`relative transition-[transform,opacity] duration-[420ms] motion-reduce:!transform-none motion-reduce:duration-[120ms] ${up ? "pointer-events-auto translate-y-0" : "-translate-y-[calc(100%+24px)] motion-reduce:opacity-0"}`}
        style={{ width: `min(${wide}px, calc(100% - 12px))`, transitionTimingFunction: up ? EASE : "cubic-bezier(.4,0,1,1)", filter: "drop-shadow(0 10px 18px rgba(0,0,0,.5))" }}
      >
        <div className="relative bg-plate text-plate-foreground" style={{ clipPath: SLANT }}>
          {children}
        </div>
        {/* The line it's over fades out from under it, never cut through. */}
        <i aria-hidden className="absolute -left-3 top-full h-6 w-screen bg-gradient-to-b from-[#0b0a10] to-transparent" />
      </div>
    </section>,
    layer
  );
}

/** The time left: the plate's foot shortening, felt and never counted (no digits, no colour change). */
function Left({ held }: { held: boolean }) {
  return <i aria-hidden data-mid-left className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-edge animate-[fold-drain_linear_forwards] motion-reduce:[animation-timing-function:steps(4)]" style={{ animationDuration: `${LIFE_MS}ms`, animationPlayState: held ? "paused" : "running" }} />;
}

/** The number to watch for, set as the score is. */
function Big({ text, n }: { text: string; n?: number }) {
  const at = n == null ? -1 : text.indexOf(` ${n} `);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at + 1)}
      <span className="type-num text-num">{n}</span>
      {text.slice(at + 1 + String(n).length)}
    </>
  );
}

/** What's true now, then the question. */
function Words({ q, small = false }: { q: Question; small?: boolean }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="type-small block text-muted-foreground">
        {q.lead}
      </span>
      <b className={`${small ? "type-row" : "type-head"} mt-0.5 block text-balance font-bold`}>
        <Big text={q.ask} n={q.track?.to} />
      </b>
    </span>
  );
}

function Third(p: LookProps) {
  const { q, s, phase, mine } = p;
  const plate = useRef<HTMLDivElement>(null);
  const settled = phase === "settled";
  const shown = phase === "ask" || phase === "mine" || phase === "said" || settled;
  // What the plate last showed stays drawn while it goes.
  const [kept, setKept] = useState(phase);
  if (shown && kept !== phase) setKept(phase);
  // Nothing chooses a chip for you: the row shows it once you've tapped Calls.
  const callsOn = useCallsChosen();
  // Answered, it goes up into the Calls chip: the eye is led to where it's watched.
  const was = useRef(phase);
  useLayoutEffect(() => {
    if (was.current === "said" && phase === "watch") flyToCalls(plate.current);
    was.current = phase;
  }, [phase]);
  return (
    <>
      <Hang shown={shown} label={settled ? "How your call went" : "A call, if you want it"}>
        <div ref={plate} data-mid-look="third" onPointerEnter={() => p.hold(true)} onPointerLeave={() => p.hold(false)} onFocus={() => p.hold(true)} onBlur={() => p.hold(false)}>
          {kept === "settled" ? (
            <Result {...p} />
          ) : (
            <div className="pb-3 pl-3 pr-5 pt-2.5">
              <div className="mb-2.5 flex items-start gap-2.5">
                <span data-mid-face className="flex-none">
                  <Mark q={q} sides={p.sides} league={p.league} />
                </span>
                <Words q={q} />
                <span className={mine ? "invisible" : ""}><Away onClick={p.onAway} /></span>
              </div>
              <Pair q={q} sides={p.sides} league={p.league} mine={mine} said={p.said} onAnswer={kept === "said" ? undefined : p.onAnswer} />
              <Under {...p} phase={kept} />
              {phase === "ask" && <Left held={p.held} />}
            </div>
          )}
        </div>
      </Hang>
      <PutAway shown={phase === "put"} />
      {(phase === "watch" || phase === "settled") && <CallsChip q={q} s={s} sides={p.sides} league={p.league} />}
      {(phase === "watch" || settled) && callsOn && <RowOver><WatchRow {...p} /></RowOver>}
      {phase === "none" && !mine && !s.answer && callsOn && <RowOver><OpenRow {...p} /></RowOver>}
    </>
  );
}

/** One line under the answers, only when there's something to say: someone's in before you, or you can still change it. */
function Under({ phase, ahead, mine }: LookProps) {
  const said = phase === "mine" && mine ? "Tap the other one to change it" : phase === "ask" && ahead ? `${ahead} has answered. You'll see it once you do` : null;
  return said ? <small className="type-small mt-2 block text-muted-foreground">{said}</small> : null;
}

/** How it went: what happened, the climb as it ended, who had it. Wrong is a miss, said by how close, never red. */
function Result(p: LookProps) {
  const r = resultWords(p.q, p.s, p.sides, p.mine);
  // The others who had it (yours is said above).
  const had = p.said.filter((x) => x.answer === p.s.answer && !x.who.you);
  return (
    <div className="pb-3 pl-3 pr-5 pt-2.5" data-mid-result={r.right ? "right" : "wrong"}>
      <div className="flex items-start gap-2.5">
        <Mark q={p.q} sides={p.sides} league={p.league} />
        <span className="min-w-0 flex-1">
          <b className="type-head block text-balance">{r.what}</b>
          <span className={`type-small mt-0.5 block ${r.right ? "font-bold text-good" : "text-muted-foreground"}`}>{r.how}</span>
        </span>
        {r.right && <b className="type-num flex-none pt-0.5 text-num-lead text-good motion-safe:animate-[chat-in_.42s_cubic-bezier(.16,1,.3,1)_both] [--rise:14px]">+1</b>}
      </div>
      {p.q.track && <div className="mt-2.5"><Climb q={p.q} s={p.s} tall /></div>}
      {had.length > 0 && (
        <span className="mt-2.5 flex items-center gap-1.5">
          <span className="flex gap-0.5">{had.map((x) => <Avatar key={x.who.id} id={x.who.id} name={x.who.name} size={20} bot={x.who.bot} />)}</span>
          <small className="type-small text-muted-foreground">
            {had.map((x) => x.who.name).join(" and ")} called it{r.right ? " too" : ""}
          </small>
        </span>
      )}
    </div>
  );
}

/** Whose call it is goes up to the Calls chip as the plate drops back: only the face (never the plate over the field or the ball), out to
 *  the right edge and up it. */
function flyToCalls(el: HTMLElement | null) {
  const face = el?.querySelector<HTMLElement>("[data-mid-face]");
  const chip = document.querySelector<HTMLElement>('[data-wa-chip="calls"]');
  if (!face || !chip || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = face.getBoundingClientRect();
  const b = chip.getBoundingClientRect();
  const ghost = face.cloneNode(true) as HTMLElement;
  Object.assign(ghost.style, { position: "fixed", display: "flex", left: `${a.left}px`, top: `${a.top}px`, zIndex: "15", pointerEvents: "none" });
  ghost.setAttribute("aria-hidden", "true");
  (document.querySelector("[data-watch-along]") ?? document.body).appendChild(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height * 0.62 - (a.top + a.height / 2);
  ghost
    .animate([{ transform: "none" }, { transform: `translate(${dx}px, 0) scale(.75)`, offset: 0.45 }, { transform: `translate(${dx}px, ${dy}px) scale(.55)` }], { duration: 560, easing: "cubic-bezier(.4,0,.2,1)" })
    .finished.finally(() => ghost.remove());
}

function useCallsChosen() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const read = () => setOn(document.querySelector('[data-wa-chip="calls"]')?.getAttribute("aria-selected") === "true");
    read();
    const t = window.setInterval(read, 150);
    return () => window.clearInterval(t);
  }, []);
  return on;
}

/** The Calls chip while one of yours is on: who to watch, and how far along its foot. */
function CallsChip({ q, s, sides, league }: { q: Question; s: Standing; sides: Side[]; league: string }) {
  const { el } = usePlace('[data-wa-chip="calls"]');
  const on = useCallsChosen();
  if (!el) return null;
  const t = q.track;
  const share = t ? Math.max(0, Math.min(1, (s.value ?? t.from) / t.to)) : 0;
  return createPortal(
    <span aria-hidden data-mid-chip className="chip-land absolute inset-0 flex flex-col items-center justify-center gap-[3px] bg-card">
      {on && <i className="chosen absolute inset-0" />}
      <small className="text-badge font-extrabold uppercase leading-none tracking-[0.06em] text-muted-foreground">Calls</small>
      <span className="relative mb-1 flex h-[22px] items-center">
        <Mark q={q} sides={sides} league={league} size={22} />
      </span>
      {t && (
        <i className="absolute inset-x-0 bottom-0 h-[3px] bg-secondary">
          <i className={`absolute inset-0 origin-left bg-foreground`} style={{ transform: `scaleX(${share})` }} />
        </i>
      )}
    </span>,
    el
  );
}

/** Over your games' row (52 px), as the row draws when Calls is the chosen chip. */
function RowOver({ children }: { children: React.ReactNode }) {
  const { el } = usePlace("[data-wa-yours] [data-wa-row]");
  if (!el) return null;
  return createPortal(<div data-mid-row className="absolute inset-0 z-[1] flex items-center gap-2.5 bg-card pl-3">{children}</div>, el);
}

/** A call you're in, being watched: whose, the climb, what you said. */
function WatchRow({ q, s, sides, league, mine }: LookProps) {
  const label = q.answers.find((a) => a.value === mine)?.label ?? "";
  return (
    <>
      <Mark q={q} sides={sides} league={league} size={32} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <b className="type-small truncate font-semibold">{q.person ? `${q.title.split(":")[0]}, ${q.track!.unit}` : q.title}</b>
          <small className="type-small flex-none text-muted-foreground">You said {label}</small>
        </span>
        {q.track && <span className="mt-1 block"><Climb q={q} s={s} /></span>}
      </span>
      {/* Your calls from before the game are behind it: the one still climbing leads. */}
      <span className="mr-3 flex flex-none items-center gap-0.5 text-muted-foreground">
        <small className="type-small">+2</small>
        <ChevronRight className="size-4" aria-hidden />
      </span>
    </>
  );
}

const shortAsk = (q: Question) => q.ask.replace("by the end of the game", "by the end");

/** One you let go by, until its window starts: still there to answer, with no mark on it. */
function OpenRow({ q, sides, league }: LookProps) {
  return (
    <>
      <Mark q={q} sides={sides} league={league} size={32} />
      <span className="min-w-0 flex-1">
        <b className="type-small block truncate font-semibold">{shortAsk(q)}</b>
        <small className="type-small block text-muted-foreground">Open till the next play</small>
      </span>
      <ChevronRight className="mr-3.5 size-4 flex-none text-muted-foreground" aria-hidden />
    </>
  );
}

/** Put away by its x: gone, and for a moment the switch that stops them, since that's when it's wanted. */
function PutAway({ shown }: { shown: boolean }) {
  return (
    <Hang shown={shown} wide={248} label="Put away">
      <span data-mid-put className="type-small flex h-11 items-center gap-1 pl-3 pr-4">
        <span className="text-muted-foreground">Closed</span>
        <button type="button" className="h-11 px-2 text-body-small font-bold underline underline-offset-[3px]">Turn these calls off</button>
      </span>
    </Hang>
  );
}

/** With others watching, now and then a call to make instead of one to answer; a tap fills it in, and it goes out as yours. */
function InviteThird(p: LookProps & { step: number; you: Who; mates: Who[] }) {
  const team = p.sides.find((s) => s.id === p.q.team);
  const who = p.mates.map((x) => x.name).join(" and ");
  if (p.step === 1)
    return (
      <Hang shown label="Make a call, if you want to">
        <div data-mid-look="invite" className="flex items-center gap-2.5 py-2.5 pl-3 pr-5">
          <Mark q={p.q} sides={p.sides} league={p.league} />
          <span className="min-w-0 flex-1">
            <span className="type-small block text-muted-foreground">Ask {who}?</span>
            <b className="type-row block text-balance font-bold leading-tight">Do the {team?.short} score on this drive?</b>
          </span>
          <button type="button" className="nd-press type-button h-11 flex-none rounded-[3px] px-4 outline-1 -outline-offset-1 outline-edge">Ask</button>
          <span className="-mr-3 self-start"><Away onClick={p.onAway} /></span>
          <Left held={false} />
        </div>
      </Hang>
    );
  return (
    <Hang shown label="Your call">
      <div data-mid-look="invite" className="pb-3 pl-3 pr-5 pt-2.5">
        <div className="mb-2.5 flex items-start gap-2.5">
          <Avatar id={p.you.id} name={p.you.name} size={40} />
          <span className="min-w-0 flex-1">
            <span className="type-small block text-muted-foreground">Asked. {who} see it now</span>
            <b className="type-head mt-0.5 block">Do the {team?.short} score on this drive?</b>
          </span>
        </div>
        <Pair q={p.q} sides={p.sides} league={p.league} mine={p.mine} said={p.mine ? p.said.slice(0, 1) : []} onAnswer={p.onAnswer} />
        <span className="mt-1.5 flex items-center justify-between">
          <small className="type-small text-muted-foreground">{p.mine ? "Theirs show as they answer" : "And you?"}</small>
          <button type="button" className="-my-1 h-11 text-body-small font-bold underline underline-offset-[3px]">Undo</button>
        </span>
      </div>
    </Hang>
  );
}

/** A person's call: a size up from the app's, their face and name first, the line a waiting call wears, the answers they chose. */
function PersonThird(p: LookProps & { by: Who }) {
  const team = p.sides.find((s) => s.id === p.q.team);
  return (
    <Hang shown wide={370} label={`${p.by.name}'s call`}>
      <div data-mid-look="person" className="pb-3.5 pl-3.5 pr-5 pt-3">
        <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-chyron" />
        <div className="mb-3 flex items-start gap-3">
          <Avatar id={p.by.id} name={p.by.name} size={48} />
          <span className="min-w-0 flex-1">
            <b className="type-row block font-bold">{p.by.name}&rsquo;s call</b>
            <b className="type-head mt-0.5 block text-balance">{team?.short} get the ball. How does it end?</b>
          </span>
          <Away onClick={p.onAway} />
        </div>
        <div className="grid grid-cols-2 gap-[3px]">
          {["Touchdown", "Field goal", "Punt", "Turnover"].map((x) => (
            <button key={x} type="button" className="nd-press type-row min-h-12 px-3 text-left font-bold outline-1 -outline-offset-1 outline-edge">{x}</button>
          ))}
        </div>
        <Left held={false} />
      </div>
    </Hang>
  );
}

/** Later, not now (the user, 2026-12-21: "the ability to bet on these, and payout based on realtime projections ... everyone given 200
 *  points to bet. You can always make a call even when you're out of points"): the same plate, each answer saying what 10 points on it
 *  comes back as at this moment. A call stays free; the stake is one quiet row under it. */
function LaterThird(p: LookProps) {
  const c = p.q.kind === "drive" ? driveOf(p.q) : null;
  const [stake, setStake] = useState(10);
  const [mine, setMine] = useState<string | null>("Field goal");
  if (!c) return null;
  return (
    <Hang shown wide={362} label="Later: points on a call">
      <div data-mid-look="later" className="pb-3 pl-3 pr-5 pt-2.5">
        <div className="mb-1 flex items-start gap-2.5">
          <Mark q={p.q} sides={p.sides} league={p.league} />
          <span className="min-w-0 flex-1">
            <span className="type-small block text-muted-foreground">{p.q.lead}</span>
            <b className="type-head mt-0.5 block">How does their drive end?</b>
          </span>
          <Away onClick={p.onAway} />
        </div>
        <div className="mb-1.5 flex items-center gap-1">
          <small className="type-small min-w-0 flex-1 text-muted-foreground">Points on it, 170 left</small>
          {[0, 10, 25, 50].map((x) => (
            <button key={x} type="button" aria-pressed={stake === x} onClick={() => setStake(x)} className={`type-num grid h-11 w-11 place-items-center text-num-row ${stake === x ? "text-foreground underline decoration-2 underline-offset-4" : "text-muted-foreground"}`}>{x}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-[3px]">
          {(["Touchdown", "Field goal", "Punt", "Turnover"] as const).map((x) => (
            <button key={x} type="button" aria-pressed={mine === x} onClick={() => setMine(x)} className={`nd-press flex min-h-12 items-center justify-between px-3 text-left outline-1 -outline-offset-1 outline-edge ${mine === x ? "chosen" : ""}`}>
              <b className="type-row font-bold">{x}</b>
              <span className="type-small text-muted-foreground">{stake ? <>pays <b className="type-num text-num-row text-foreground">{pays(c[x], stake)}</b></> : "free"}</span>
            </button>
          ))}
        </div>
      </div>
    </Hang>
  );
}
const driveOf = (q: Question) => driveChances({ togo: q.togo ?? null, left: q.period % 2 ? 1500 : 600, period: q.period, lead: 3, off: 290, def: 290 });

// ---- B: in the chat ----

/** A place at the foot of the chat's list, the app's own lines above it. */
function useChatFoot(): HTMLElement | null {
  const { el } = usePlace("[data-sport-chat]");
  const [li, setLi] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!el) return;
    const x = document.createElement("li");
    x.dataset.midChat = "";
    el.appendChild(x);
    setLi(x); // eslint-disable-line react-hooks/set-state-in-effect -- a dev lab's own node in the app's list
    // New lines land after it as they come; it holds the foot while it's asking.
    const down = window.setInterval(() => (el.scrollTop = el.scrollHeight), 300);
    return () => {
      window.clearInterval(down);
      x.remove();
    };
  }, [el]);
  return li;
}

function InChat(p: LookProps) {
  const li = useChatFoot();
  const { q, s, phase, mine } = p;
  if (!li || phase === "wait") return null;
  const now = document.querySelector("[data-sport-where]")?.textContent ?? "";
  const stamp = phase === "settled" || phase === "watch" ? now : `Q${q.period} ${q.clock}`;
  const line = (left: React.ReactNode, right: React.ReactNode) => (
    <span className="flex min-w-0 items-center gap-2 rounded-[4px] bg-secondary/60 px-2.5 py-2">
      <Mark q={q} sides={p.sides} league={p.league} size={26} />
      <span className="min-w-0 flex-1">{left}</span>
      {right}
    </span>
  );
  return createPortal(
    <div data-mid-look="chat" className="grid grid-cols-[50px_1fr] gap-2 motion-safe:animate-[chat-in_.42s_cubic-bezier(.16,1,.3,1)_both]">
      <span className="type-num pt-[3px] text-detail text-muted-foreground">{stamp}</span>
      {phase === "settled" ? (
        <span className="rounded-[4px] bg-plate"><Result {...p} /></span>
      ) : phase === "none" || phase === "put" ? (
        line(<><b className="type-small block font-semibold">{shortAsk(q)}</b><small className="type-small text-muted-foreground">Open till the next play</small></>, <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />)
      ) : phase === "watch" ? (
        line(
          <>
            <b className="type-small block font-semibold">{q.title}</b>
            {q.track && <span className="mt-1 block"><Climb q={q} s={s} /></span>}
          </>,
          <small className="type-small flex-none text-muted-foreground">You said {q.answers.find((a) => a.value === mine)?.label}</small>
        )
      ) : (
        <span className="relative block rounded-[4px] bg-plate p-3">
          <span className="mb-2.5 flex items-start gap-2.5">
            <Mark q={q} sides={p.sides} league={p.league} size={36} />
            <Words q={q} />
            <span className={mine ? "invisible" : ""}><Away onClick={p.onAway} /></span>
          </span>
          <Pair q={q} sides={p.sides} league={p.league} mine={mine} said={p.said} onAnswer={phase === "said" ? undefined : p.onAnswer} />
          <Under {...p} />
          {phase === "ask" && <Left held={p.held} />}
        </span>
      )}
    </div>,
    li
  );
}

// ---- C: the strip's own line ----

function InStrip(p: LookProps) {
  const { q, s, phase, mine } = p;
  const r = resultWords(q, s, p.sides, mine);
  const callsOn = useCallsChosen();
  if (phase === "none" && callsOn && !mine && !s.answer) return <RowOver><OpenRow {...p} /></RowOver>;
  if (phase === "wait" || phase === "none" || phase === "put") return null;
  return (
    <RowOver>
      <div key={phase} data-mid-look="strip" className="flex min-w-0 flex-1 items-center gap-2.5 motion-safe:animate-[count-roll_.42s_cubic-bezier(.16,1,.3,1)_both]">
        {phase === "watch" ? (
          <WatchRow {...p} />
        ) : (
          <>
            <Mark q={q} sides={p.sides} league={p.league} size={32} />
            {phase === "settled" ? (
              <span className="min-w-0 flex-1 pr-3">
                <span className="flex items-baseline justify-between gap-2">
                  <b className="type-small truncate font-semibold">{r.what}</b>
                  <b className={`type-small flex-none ${r.right ? "text-good" : "font-normal text-muted-foreground"}`}>{r.right ? "You called it +1" : "Not this time"}</b>
                </span>
                {q.track && <span className="mt-1 block"><Climb q={q} s={s} /></span>}
              </span>
            ) : (
              <>
                <span className="min-w-0 flex-1">
                  <span className="type-small flex items-center gap-1 truncate text-muted-foreground">
                    {phase === "said" ? p.said.filter((x) => !x.who.you).map((x) => <span key={x.who.id} className="flex items-center gap-1"><Avatar id={x.who.id} name={x.who.name} size={16} bot={x.who.bot} />{x.who.name} {q.answers.find((a) => a.value === x.answer)?.label.toLowerCase()}</span>) : q.lead}
                  </span>
                  <b className="type-row line-clamp-2 block font-bold leading-tight">{shortAsk(q)}</b>
                </span>
                <span className="flex flex-none self-stretch">
                  {q.answers.map((a) => (
                    <button key={a.value} type="button" data-mid-answer={a.value} aria-pressed={mine === a.value} disabled={phase === "said"} onClick={() => p.onAnswer(a.value)} className={`nd-press type-row grid w-12 place-items-center border-l border-border font-bold ${mine === a.value ? "chosen" : mine ? "text-muted-foreground" : ""}`}>
                      {a.team ? <Mark q={{ ...q, person: null, team: a.team }} sides={p.sides} league={p.league} size={30} /> : a.label}
                    </button>
                  ))}
                </span>
              </>
            )}
          </>
        )}
      </div>
      {phase === "ask" && <Left held={p.held} />}
    </RowOver>
  );
}

// ---- off, and the night's tally ----

/** The one switch, first in the live view's own panel of what shows on it (the sliders by the chat). */
function OffSwitch() {
  const { el } = usePlace("[data-chat-filter-panel]");
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (el && el.firstElementChild && !(el.firstElementChild as HTMLElement).dataset.midOff) {
      const x = document.createElement("div");
      x.dataset.midOff = "1";
      x.className = "border-b border-border";
      el.prepend(x);
    }
  }, [el]);
  const spot = el?.querySelector<HTMLElement>("[data-mid-off]") ?? null;
  return spot ? createPortal(<FilterSwitch data="midgame" label="Calls during the game" line={on ? "About 8 a game, only in breaks" : "Off for you · your couch's still come"} on={on} onToggle={() => setOn((x) => !x)} />, spot) : null;
}

/** The night's tally at the final: who had the most right. Answering none is no row of zeros, just not in it. */
function Tally({ open0, questions, seen, sides, league, you, othersOf, over }: { open0: boolean; questions: Question[]; seen: Parameters<typeof standing>[1]; sides: Side[]; league: string; you: Who; othersOf: (q: Question) => Said; over: boolean }) {
  const MINE: Partial<Record<Kind, string>> = { drive: "yes", player: "yes", half: "1", points: "yes", again: "yes" };
  // Folded: who had how many. The calls themselves are a tap down.
  const [open, setOpen] = useState(open0);
  const rows = questions.map((q) => {
    const s = standing(q, seen, sides, over);
    const raw = MINE[q.kind];
    const mine = raw == null ? null : raw === "0" || raw === "1" ? q.answers[Number(raw)].value : raw;
    return { q, s, mine, said: [...(mine ? [{ who: you, answer: mine }] : []), ...othersOf(q)] as Said };
  });
  const by = new Map<string, { who: Who; n: number }>();
  for (const r of rows) for (const x of r.said) by.set(x.who.id, { who: x.who, n: (by.get(x.who.id)?.n ?? 0) + (x.answer === r.s.answer ? 1 : 0) });
  const order = [...by.values()].sort((a, b) => b.n - a.n || Number(!!b.who.you) - Number(!!a.who.you));
  return (
    <Hang shown wide={350} label="Calls tonight">
      <div data-mid-look="tally" className="pb-2 pl-3 pr-5 pt-3">
        <button type="button" aria-expanded={open} onClick={() => setOpen((x) => !x)} className="flex w-full items-center justify-between text-left">
          <b className="type-head">Calls during the game</b>
          <ChevronRight className={`size-4 text-muted-foreground ${open ? "rotate-90" : ""}`} aria-hidden />
        </button>
        <span className="mt-2 flex gap-4 pb-2">
          {order.map((x) => (
            <span key={x.who.id} className="flex items-center gap-2">
              <Avatar id={x.who.id} name={x.who.name} size={28} bot={x.who.bot} />
              <span>
                <small className="type-small block text-muted-foreground">{x.who.you ? "You" : x.who.name}</small>
                <b className={`type-row ${x.n === order[0].n ? "" : "text-muted-foreground"}`}><span className="type-num text-num">{x.n}</span> right</b>
              </span>
            </span>
          ))}
        </span>
        {open && (
          <ul className="border-t border-border">
            {rows.map(({ q, s, mine }) => {
              const r = resultWords(q, s, sides, mine);
              return (
                <li key={q.id} className="flex items-center gap-2.5 border-b border-border py-1.5 last:border-b-0">
                  <small className="type-num w-5 flex-none text-detail text-muted-foreground">Q{q.period}</small>
                  <span className="grid w-7 flex-none place-items-center"><Mark q={q} sides={sides} league={league} size={26} /></span>
                  <span className="type-small min-w-0 flex-1 truncate">{r.what}</span>
                  <small className={`type-small flex-none ${r.right ? "font-bold text-good" : "text-muted-foreground"}`}>{r.right == null ? "No answer" : r.right ? "+1" : "Not this time"}</small>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Hang>
  );
}
