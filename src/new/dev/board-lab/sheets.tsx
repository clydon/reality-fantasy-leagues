"use client";

// What a part opens when it's more than a row of controls (docs/design-round/game-board-shape.md): the questions a game asks, one of them, one more; how long it runs; who's in it. The same
// six controls as everything else (levers.tsx), and never more than one page down.
import { useState, type ReactNode } from "react";
import { ArrowUpDown, ChevronLeft, ChevronRight, Minus, Plus, Quote, Trophy } from "lucide-react";
import * as C from "@/lib/game/start-gallery/index.js";
import type { PageFacts } from "@/lib/game/start-gallery/index.js";
import { Chips, Line, type Season, type Spec } from "./board";
import { Frame, Label, Lever, LIT, Step, Toggle } from "./levers";
import { Num, Pick, Tick } from "./kit";

/* eslint-disable @typescript-eslint/no-explicit-any -- the catalogue is read loosely here */
type Set = (f: (s: Spec) => Spec) => void;

/** What a question's answer is, drawn. */
const AnswerArt = ({ q, i }: { q: any; i: number }) => (
  <span className="flex w-[52px] flex-none gap-[3px]">
    {q.answer === "yesNo" ? (
      ["Y", "N"].map((x) => <b key={x} className="type-caption grid size-[24px] place-items-center rounded-[2px] bg-foreground/[.16] text-[15px] leading-none">{x}</b>)
    ) : ["number", "overUnder", "choice", "chips", "split"].includes(q.answer) ? (
      <Num size={24}>{typeof q.line === "number" ? q.line : "#"}</Num>
    ) : (
      [0, 1].map((k) => <Pick key={k} i={i * 2 + k + 1} w={24} h={28} />)
    )}
  </span>
);
/** What each kind of question asks for, drawn. */
const art = (i: number, o: { out?: boolean } = {}) => <Pick i={i} w={30} h={36} {...o} />;
const words = (x: ReactNode, size = 26) => <Num size={size}>{x}</Num>;
const KIND_ART: Record<string, () => ReactNode> = {
  out: () => art(8, { out: true }),
  winner: () => <>{art(0)}<Trophy className="size-6" /></>,
  who: () => <>{art(1)}<Tick size={18} /></>,
  happens: () => <span className="flex gap-1">{["Y", "N"].map((x) => <b key={x} className="type-caption grid size-[30px] place-items-center rounded-[2px] bg-foreground/[.16] text-[19px] leading-none">{x}</b>)}</span>,
  count: () => words("0–9"),
  ou: () => <>{words("5.5")}<ArrowUpDown className="size-5" /></>,
  most: () => <span className="flex items-end gap-1">{[14, 24, 36].map((h, i) => <i key={h} className={`w-3 rounded-[2px] ${i === 2 ? "bg-foreground/70" : "bg-foreground/25"}`} style={{ height: h }} />)}</span>,
  first: () => <>{words("1", 24)}{art(3)}</>,
  group: () => <span className="flex gap-1">{["#c0653a", "#3d7fb0", "#7c9a3d"].map((c) => <i key={c} className="h-8 w-3.5 rounded-[2px]" style={{ background: c }} />)}</span>,
  choice: () => words("0 1 2+", 22),
  order: () => <>{[1, 2, 3].map((n) => <span key={n} className="flex flex-col items-center gap-0.5"><Num size={12}>{n}</Num><Pick i={n + 2} w={18} h={22} /></span>)}</>,
  confidence: () => <>{[3, 2, 1].map((n) => <span key={n} className="flex flex-col items-center gap-0.5"><Num size={12}>{n}</Num><Pick i={n + 4} w={18} h={22} /></span>)}</>,
  votes: () => <>{words("5.5")}<ArrowUpDown className="size-5" /></>,
  split: () => words("5–3"),
  pairs: () => <><Pick i={1} w={26} h={32} /><Num size={13} className="text-muted-foreground">VS</Num><Pick i={4} w={26} h={32} /></>,
  phase: () => <span className="flex items-end gap-[3px]">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={`w-2.5 rounded-[1.5px] ${i > 2 ? "bg-[#7fb0e6]/80" : "bg-foreground/30"}`} style={{ height: 20 }} />)}</span>,
  leader: () => <>{art(0)}{words("1st", 18)}</>,
  quote: () => <Quote className="size-8" fill="currentColor" />,
  trivia: () => words("?", 38),
  chips: () => <Chips size={36} />,
  role: () => words("?", 38),
};
/** The kinds one more can be, in the fewest words. */
const KINDS: Record<string, string> = {
  out: "Who goes home", winner: "Who wins", who: "Who does it", happens: "Yes or no", count: "How many", ou: "Over or under", most: "Who does most", first: "Who’s first", group: "Which team", choice: "Pick a number", order: "In what order", confidence: "Rank them", votes: "How many votes",
  split: "The final vote", pairs: "Who outlasts", phase: "When it turns", role: "Who’s a traitor", leader: "Top scorer", quote: "Who says it", trivia: "Trivia", chips: "Spread your chips",
};
const POINTS = (q: any) => (q.odds ? `×${q.odds}` : q.wager ? "×2" : `+${q.points}`);

/** Every question it asks: a tap opens it. And one more. */
export function Questions({ s, pg, set, one, setOne }: { s: Spec; pg: PageFacts; set: Set; one: number | "add" | null; setOne: (i: number | "add" | null) => void }) {
  const asks: any[] = s.ask ?? [];
  if (one === "add")
    return (
      <div className="grid grid-cols-3 gap-1.5">
        {C.questionKindsFor(pg).map((k) => {
          const r = C.addQuestion(s, k.id, pg);
          if (!r.added || !C.check(r.spec, pg).ok) return null;
          return (
            <button key={k.id} type="button" onClick={() => (set(() => r.spec), setOne(r.index))} className="nd-press flex min-h-[88px] min-w-0 flex-col items-center justify-center gap-2 rounded-[3px] bg-foreground/[.06] px-1 py-2 text-center">
              <span className="flex h-10 items-center justify-center gap-1">{KIND_ART[k.id]?.() ?? words("?", 34)}</span>
              <b className="text-balance text-body-small font-bold leading-tight">{KINDS[k.id] ?? k.name}</b>
            </button>
          );
        })}
      </div>
    );
  if (typeof one === "number" && asks[one]) {
    const q = asks[one];
    const list = C.questionControls(q, pg).filter((c) => !["each", "from", "fallback"].includes(c.id) && !(c.id === "points" && (q.wager || q.odds)));
    return (
      <>
        <div className="mb-2 flex items-center gap-3 rounded-[4px] bg-background/45 px-3.5 py-3">
          <AnswerArt q={q} i={one} />
          <b className="min-w-0 flex-1 text-body font-bold leading-snug">{q.ask}</b>
          <Num size={26}>{POINTS(q)}</Num>
        </div>
        <div className="overflow-hidden rounded-[4px] bg-card">
          {list.map((c) => <Lever key={c.id} s={s} pg={pg} change="question" c={c} question={one} onSet={(v) => set((x) => C.setQuestion(x, one, c.id, v, pg))} />)}
        </div>
        {asks.length > 1 && <TakeOut onClick={() => (set((x) => ({ ...x, ask: x.ask.filter((_: unknown, i: number) => i !== one) })), setOne(null))} />}
      </>
    );
  }
  const room = !s.card && asks.length < 12;
  return (
    <div className="mb-2 overflow-hidden rounded-[4px] bg-card">
      {asks.map((q, i) => (
        <button key={q.id} type="button" onClick={() => setOne(i)} className="nd-press flex min-h-[58px] w-full items-center gap-2.5 border-t border-border px-3 py-2 text-left first:border-t-0">
          <AnswerArt q={q} i={i} />
          <span className="min-w-0 flex-1 text-row font-semibold leading-tight">{q.ask}</span>
          <Num size={22}>{POINTS(q)}</Num>
          <ChevronRight className="-mr-1 size-4 flex-none text-muted-foreground" aria-hidden />
        </button>
      ))}
      {room && (
        <button type="button" onClick={() => setOne("add")} className="nd-press flex min-h-[54px] w-full items-center gap-2.5 border-t border-border px-3 text-left">
          <span className="grid w-[52px] flex-none place-items-center"><Plus className="size-5" strokeWidth={2.75} aria-hidden /></span>
          <b className="text-row font-bold">Another question</b>
        </button>
      )}
    </div>
  );
}

/** Something that was put in taken out again, last and quiet. */
export const TakeOut = ({ onClick }: { onClick: () => void }) => (
  <button type="button" data-take-out onClick={onClick} className="nd-press mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-[4px] bg-foreground/[.06] text-row font-bold">
    <Minus className="size-4.5" strokeWidth={2.75} aria-hidden />
    Take it out
  </button>
);

/** How long it runs: the usual ends, drawn on the season's own line, or any episode still to come. */
export function Long({ s, pg, se, set }: { s: Spec; pg: PageFacts; se: Season; set: Set }) {
  const to = s.span?.to ?? null;
  const end = typeof to === "number" ? to : se.total;
  const cap = `${se.part[0].toUpperCase()}${se.part.slice(1)}`;
  const put = (v: unknown) => set((x) => ({ ...x, span: { ...x.span, to: v } }));
  const holds = (v: unknown) => C.check({ ...s, span: { ...s.span, to: v } }, pg).ok;
  const later = (pg.later ?? [])[0];
  const mid = later ? Math.round((se.next + se.total) / 2) : null;
  const ways = ([["night", `This ${se.part}`, se.next, se.next], later ? ["merge", `To ${later.name?.toLowerCase() === "merged" ? "the merge" : later.name}`, mid, { phase: later.id }] : null, ["end", `To the ${se.end}`, se.total, null]] as const).filter((w): w is NonNullable<typeof w> => !!w && holds(w[3]));
  const on = to === null ? "end" : typeof to === "object" ? "merge" : to === se.next ? "night" : null;
  const [own, setOwn] = useState(false);
  const step = (d: number) => {
    const v = end + d;
    put(v >= se.total ? null : v);
  };
  if (ways.length < 2 && !holds(se.total - 1)) return null;
  return (
    <>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${ways.length}, minmax(0,1fr))` }}>
        {ways.map(([id, name, at, v]) => (
          <button key={String(id)} type="button" aria-pressed={on === id && !own} onClick={() => (setOwn(false), put(v))} className={`nd-press flex min-w-0 flex-col justify-end gap-2 rounded-[4px] px-2 pb-3 pt-2 text-center ${on === id ? LIT : "bg-foreground/[.06]"}`}>
            <Line se={{ ...se, next: 0 }} from={id === "night" ? (at as number) : 1} to={at as number} h={46} />
            <b className="text-balance text-body-small font-bold leading-tight">{String(name)}</b>
          </button>
        ))}
      </div>
      {typeof to !== "object" || to === null ? (
        <div className="mt-2 overflow-hidden rounded-[4px] bg-card">
          <Frame>
            <Label>Last {se.part}</Label>
            <span className="flex flex-none items-center gap-1">
              <Step dir={-1} off={end <= se.next || !holds(end - 1)} what={`Last ${se.part}`} onClick={() => step(-1)} />
              <Num key={end} size={34} className="board-in w-[46px] text-center">{end}</Num>
              <Step dir={1} off={end >= se.total} what={`Last ${se.part}`} onClick={() => step(1)} />
            </span>
          </Frame>
        </div>
      ) : null}
      <span className="sr-only">{cap}</span>
    </>
  );
}

/** Who can come in, sides, and a start for whoever's new. */
export function PeopleSheet({ s, pg, set }: { s: Spec; pg: PageFacts; set: Set }) {
  const states = C.changeStates(s, "who", pg);
  const row = (id: string, name: string) => {
    const st = states.find((x) => x.id === id);
    if (!st || (!st.on && st.why)) return null;
    return (
      <div key={id} className="border-t border-border first:border-t-0">
        <Frame>
          <Label>{name}</Label>
          <Toggle on={st.on} name={name} onClick={() => set((x) => (st.on ? C.dropChange(x, id, pg) : C.applyChange(x, id, pg)))} />
        </Frame>
        {st.on && st.controls.map((c) => <Lever key={c.id} s={s} pg={pg} change={id} c={c} onSet={(v) => set((x) => C.setControl(x, id, c.id, v, pg))} />)}
      </div>
    );
  };
  const join = C.controlsFor(s, "join", pg)[0];
  return (
    <div className="overflow-hidden rounded-[4px] bg-card">
      {join && <Lever s={s} pg={pg} change="join" c={join} onSet={(v) => set((x) => C.setControl(x, "join", "join", v, pg))} />}
      {row("teams", "Teams")}
      {row("handicap", "Head start")}
    </div>
  );
}
export const Back = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick} className="nd-press -ml-2 flex items-center gap-1 text-left uppercase">
    <ChevronLeft className="size-6 flex-none" aria-label="Back" />
    {children}
  </button>
);
