"use client";

// What a part opens when it's more than a row of controls (docs/design-round/game-board-shape.md): the questions a game asks, one of them, one more; how it's won; how long it runs;
// when it's due; what happens when somebody of yours is out; who can come in. The same six controls as everything else (levers.tsx), and never more than one page down.
import { useMemo, useState, type ReactNode } from "react";
import { ArrowUpDown, ChevronRight, Clock, Minus, Plus, Quote, Shield, Trophy, Tv } from "lucide-react";
import * as C from "@/lib/game/start-gallery/index.js";
import type { Control, PageFacts } from "@/lib/game/start-gallery/index.js";
import { askOf, winOf, type BoardAsk, type BoardFacts, type BoardSeason, type Spec } from "@/lib/game/game-board";
import { ASK_KINDS, inWords, RARER, sayOf, valueOf, type AdvancedRow, type LeverWords } from "@/lib/game/game-levers";
import { asksMore, heldTo, isOpen, leanedOn, outWay, type BoardRun, type BoardState, type Edge, type LockState, type Open, type OutWay, type Tap } from "@/lib/game/game-taps";
import { whyOf } from "@/lib/game/game-why";
import { endOf, startOf } from "@/lib/game/spans";
import { Switch } from "../../settings/controls";
import { Row } from "./advanced";
import { AdvancedLine } from "./advanced-line";
import { AnswerArt, Line, OutArt, WinArt } from "./block";
import { Frame, Label, Levers, Picks, Step, Stepped, Toggle } from "./controls";
import { Lever } from "./levers";
import { Blank, Cast, Chips, Num, Person, someOf, Tick, useBoard, type Board } from "./kit";
import { Said } from "./why";

/** What every sheet reads: the game as it stands with what's been tapped on it, what of it can change, and where a tap goes. */
export interface Part {
  b: BoardState;
  pg: PageFacts;
  open: Open;
  tap: (t: Tap) => void;
  /** The sheet's question mark's been tapped: what each thing in it does. */
  help?: boolean;
  /** Its questions as a game like it comes, by id: what's said to be changed of one goes by them. */
  came?: readonly Spec[] | null;
}
const cap = (w: string) => (w ? w[0].toUpperCase() + w.slice(1) : w);

// ---------- the questions ----------

const words = (x: ReactNode, size = 26) => <Num size={size}>{x}</Num>;
const face = (b: Board, i: number, w = 30, h = 36) => <Cast face={someOf(b, i)} w={w} h={h} />;
const ranked = (b: Board, ns: number[], from: number) => <>{ns.map((n) => <span key={n} className="flex flex-col items-center gap-0.5"><Num size={12}>{n}</Num>{face(b, n + from, 18, 22)}</span>)}</>;
/** What each kind of question asks for, drawn. */
const KIND_ART: Record<string, (b: Board) => ReactNode> = {
  out: (b) => <Cast face={b.p.gone} w={30} h={36} out />,
  winner: (b) => <>{face(b, 0)}<Trophy className="size-6" aria-hidden /></>,
  who: () => <><Cast face={null} w={30} h={36} /><Tick size={18} /></>,
  happens: () => <span className="flex gap-1">{["Y", "N"].map((x) => <b key={x} className="type-caption grid size-[30px] place-items-center rounded-[2px] bg-foreground/[.16] leading-none" style={{ fontSize: 19 }}>{x}</b>)}</span>,
  count: () => words("0–9"),
  ou: () => <>{words("5.5")}<ArrowUpDown className="size-5" aria-hidden /></>,
  most: () => <span className="flex items-end gap-1">{[14, 24, 36].map((h, i) => <i key={h} className={`w-3 rounded-[2px] ${i === 2 ? "bg-foreground/70" : "bg-foreground/25"}`} style={{ height: h }} />)}</span>,
  first: (b) => <>{words("1", 24)}{face(b, 3)}</>,
  group: () => <span className="flex gap-1">{[0, 1, 2].map((i) => <Blank key={i} w={22} h={32}><Shield className="size-4" strokeWidth={2.5} aria-hidden /></Blank>)}</span>,
  choice: () => words("0 1 2+", 22),
  order: (b) => ranked(b, [1, 2, 3], 2),
  confidence: (b) => ranked(b, [3, 2, 1], 4),
  votes: () => <>{words("5.5")}<ArrowUpDown className="size-5" aria-hidden /></>,
  split: () => words("5–3"),
  pairs: (b) => <>{face(b, 1, 26, 32)}<Num size={13} className="text-muted-foreground">VS</Num>{face(b, 4, 26, 32)}</>,
  phase: () => <span className="flex items-end gap-[3px]">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={`h-5 w-2.5 rounded-[1.5px] ${i > 2 ? "bg-[#7fb0e6]/80" : "bg-foreground/30"}`} />)}</span>,
  leader: (b) => <>{face(b, 0)}{words("1st", 18)}</>,
  quote: () => <Quote className="size-8" fill="currentColor" aria-hidden />,
  chips: () => <Chips size={36} />,
};

/** What one's worth, and what that's for, where it isn't only for being right ("a spot", "to share"). */
const Pays = ({ q, className = "", size = 22 }: { q: BoardAsk; className?: string; size?: number }) => (
  <span className={`flex flex-none items-baseline gap-1 ${className}`}>
    <Num size={size}>{q.worth}</Num>
    {q.each && <span className="text-detail font-semibold text-muted-foreground">{q.each}</span>}
  </span>
);
/** Every question it asks: a tap opens it, and one more under them. Where only which ones it asks can change (a game on today's settings), each has its switch, and what else this season
 *  could ask is under its own. */
/** Asked once, and shut as it starts: too late for one that has. */
const shutAsItStarts = (q: Spec | null | undefined): boolean => !!q && q.asked === "once" && (q.closes ?? "start") === "start";
export function Questions({ b, pg, open, tap, came, at, onAt }: Part & { at: number | "add" | null; onAt: (to: number | "add" | null) => void }) {
  const board = useBoard();
  const s = b.spec;
  const asks: Spec[] = s.ask ?? [];
  // All of them, on a game nobody's moved in. On one that's on, those nobody has answered yet, and one more.
  const every = isOpen(open, "question");
  const mine = heldTo(open, "ask")?.only ?? null;
  const more = (every || isOpen(open, "another")) && asksMore(s);
  const edits = every || !!mine || more;
  const begun = !every && (startOf(s) ?? Infinity) < (pg.line?.next ?? Infinity);
  const kinds = useMemo(() => (at === "add" ? C.questionKindsFor(pg).flatMap((k) => { const r = C.addQuestion(s, k.id, pg); return r.added && (!begun || !shutAsItStarts(r.question)) && C.check(r.spec, pg).ok ? [{ id: k.id, name: k.name, index: r.index }] : []; }) : []), [at, s, pg, begun]);
  if (at === "add")
    return (
      <>
      <OwnWords pg={pg} onAdd={(words, moment) => (tap({ own: [words, moment] }), onAt(asks.length))} />
      <div className="grid grid-cols-3 gap-1.5">
        {kinds.map((k) => (
          <button key={k.id} type="button" data-kind={k.id} onClick={() => (tap({ another: k.id }), onAt(k.index))} className="nd-press flex min-h-[88px] min-w-0 flex-col items-center justify-center gap-2 rounded-[3px] bg-foreground/[.06] px-1 py-2 text-center">
            <span className="flex h-10 items-center justify-center gap-1">{KIND_ART[k.id]?.(board) ?? words("?", 34)}</span>
            <b className="text-balance text-body-small font-bold leading-tight">{inWords(ASK_KINDS[k.id] ?? k.name, board.words)}</b>
          </button>
        ))}
      </div>
      </>
    );
  if (typeof at === "number" && asks[at]) return <OneQuestion key={at} b={b} pg={pg} tap={tap} came={came} at={at} onOut={() => onAt(null)} />;
  const row = "flex min-h-[58px] w-full items-center gap-2.5 border-t border-border px-3 py-2 text-left first:border-t-0";
  if (!edits) {
    const picks = isOpen(open, "asked");
    const all = [...asks.filter((q) => q.answer !== "ticket").map((q) => ({ q, on: true })), ...(picks ? b.offered.map((q) => ({ q, on: false })) : [])];
    const ids = asks.map((q) => q.id as string);
    return (
      <div className={`overflow-hidden rounded-[4px] ${picks ? "bg-card" : "bg-background/45"}`}>
        {all.map(({ q: raw, on }, i) => {
          const q = askOf(raw, b.spec);
          const inside = (
            <>
              <span className="max-[359px]:hidden"><AnswerArt q={q} i={i} /></span>
              <span className={`min-w-0 flex-1 text-row font-semibold leading-tight ${on ? "" : "text-muted-foreground"}`}>{q.says}</span>
              <Pays q={q} className={on ? "" : "text-muted-foreground"} />
            </>
          );
          if (!picks) return <div key={q.id} className={row}>{inside}</div>;
          // It always asks something, so the last one on stays; so does one that another's about.
          const last = on && (ids.length === 1 || leanedOn(s, q.id));
          return (
            <button key={q.id} type="button" role="switch" aria-checked={on} data-ask={q.id} disabled={last} onClick={() => tap({ asked: on ? ids.filter((x) => x !== q.id) : [...ids, q.id] })} className={`nd-press ${row}`}>
              {inside}
              <Switch on={on} faint={last} />
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <div className="mb-2 overflow-hidden rounded-[4px] bg-card">
      {asks.map((raw, i) => {
        const q = askOf(raw, b.spec);
        if (!every && !mine?.includes(q.id))
          return (
            <div key={q.id} className={row}>
              <AnswerArt q={q} i={i} />
              <span className="min-w-0 flex-1 text-row font-semibold leading-tight">{q.says}</span>
              <Pays q={q} />
              <i className="-mr-1 size-4 flex-none" aria-hidden />
            </div>
          );
        return (
          <button key={q.id} type="button" onClick={() => onAt(i)} className={`nd-press ${row}`}>
            <AnswerArt q={q} i={i} />
            <span className="min-w-0 flex-1 text-row font-semibold leading-tight">{q.says}</span>
            <Pays q={q} />
            <ChevronRight className="-mr-1 size-4 flex-none text-muted-foreground" aria-hidden />
          </button>
        );
      })}
      {more && (
        <button type="button" data-another onClick={() => onAt("add")} className="nd-press flex min-h-[54px] w-full items-center gap-2.5 border-t border-border px-3 text-left">
          <span className="grid w-[52px] flex-none place-items-center"><Plus className="size-5" strokeWidth={2.75} aria-hidden /></span>
          <b className="text-row font-bold">Another question</b>
        </button>
      )}
    </div>
  );
}

/** One of its questions: what it asks, what it's worth, and its own controls. */
function OneQuestion({ b, pg, tap, came, at, onOut }: Pick<Part, "b" | "pg" | "tap" | "came"> & { at: number; onOut: () => void }) {
  const { words } = useBoard();
  const raw = b.spec.ask[at];
  const q = askOf(raw, b.spec);
  const all = useMemo(() => {
    const list = C.questionControls(raw, pg, b.spec).filter((c) => !(c.id === "points" && (raw.wager || raw.odds || b.spec.rank?.by === "coop")));
    // What there's a choice about, and only that: most of the rarer ones are for one kind of question.
    const rows = list.filter((c) => c.more && !FIRST.has(c.id)).filter((c) => { const r = C.reachOfQuestion(b.spec, at, c.id, pg); return !!r && (c.kind === "switch" || (r.options?.length ?? 0) + (r.other ? 1 : 0) > 1 || (r.min !== undefined && r.min < (r.max ?? r.min))); });
    return { main: list.filter((c) => !c.more || FIRST.has(c.id)), rows };
  }, [b.spec, raw, at, pg]);
  return (
    <>
      <div className="mb-2 flex items-center gap-3 rounded-[4px] bg-background/45 px-3.5 py-3">
        <AnswerArt q={q} i={at} />
        <b className="min-w-0 flex-1 text-body font-bold leading-snug">{q.says}</b>
        <Pays q={q} size={26} />
      </div>
      <Levers>{all.main.map((c) => <Lever key={c.id} s={b.spec} pg={pg} change="question" c={c} question={at} onSet={(v) => tap({ ask: [at, c.id, v] })} />)}</Levers>
      <More rows={all.rows} was={came?.find((x) => x.id === raw.id) ?? null} b={b} pg={pg} at={at} put={tap} words={words} />
      {b.spec.ask.length > 1 && <TakeOut onClick={() => (tap({ drop: at }), onOut())} />}
    </>
  );
}
/** Of what the catalogue keeps back, what a question's page says all the same. */
const FIRST: ReadonlySet<string> = new Set(["closes", "pick"]);
/** The rarer things about one question: each a row, as a game's own are in Advanced, and shut till somebody wants them. */
function More({ rows, was, b, pg, at, put, words }: { rows: Control[]; /** It, as it came. One that was put in has nothing said of it to be changed: how it is is how somebody put it in. */ was: Spec | null; b: BoardState; pg: PageFacts; at: number; put: (t: Tap) => void; words: LeverWords }) {
  const [open, setOpen] = useState(false);
  const [one, setOne] = useState<string | null>(null);
  const [why, setWhy] = useState(false);
  const as = useMemo(() => (was ? C.questionControls(was, pg, b.spec) : null), [was, pg, b.spec]);
  if (!rows.length) return null;
  const is = rows.map((c): AdvancedRow => {
    const then = as?.find((x) => x.id === c.id);
    const lever = { change: "question", c };
    return { key: `question.${c.id}`, name: sayOf("question", c, words), value: valueOf(lever, words), can: true, changed: !!as && JSON.stringify(c.value ?? c.def) !== JSON.stringify(then?.value ?? c.def), lever };
  });
  return (
    <AdvancedLine n={is.length} changed={is.filter((r) => r.changed).length} open={open} onOpen={() => setOpen(!open)}>
      <div className="bg-card py-1.5">
        {is.map((r) => <Row key={r.key} r={r} up={one === r.key} onUp={() => (setOne(one === r.key ? null : r.key), setWhy(false))} why={why} onWhy={() => setWhy(!why)} b={b} pg={pg} open={{}} put={put} ask={at} />)}
      </div>
    </AdvancedLine>
  );
}
/** One of their own: what they'd ask, in their words. What settles it is the show's moment it sounds like; where none does, they say which. */
function OwnWords({ pg, onAdd }: { pg: PageFacts; onAdd: (words: string, moment: string) => void }) {
  const [text, setText] = useState("");
  const [which, setWhich] = useState(false);
  const moments = pg.moments.filter((m) => m.label && m.answeredBy !== "couch");
  if (pg.sport || !moments.length) return null;
  const ready = text.trim().length > 2;
  const add = () => {
    if (!ready) return;
    const m = C.momentFor(text, { ...pg, moments });
    if (m) onAdd(text, m);
    else setWhich(true);
  };
  return (
    <div data-own-question className="mb-2 rounded-[4px] bg-card p-3">
      <form className="flex items-center gap-1.5" onSubmit={(e) => (e.preventDefault(), add())}>
        <input value={text} onChange={(e) => (setText(e.target.value), setWhich(false))} maxLength={199} enterKeyHint="done" aria-label="Ask one of your own" placeholder="Ask your own" className="h-12 min-w-0 flex-1 rounded-[3px] bg-foreground/[.07] px-3 text-body font-semibold placeholder:text-muted-foreground" />
        <button type="submit" aria-label="Add it" disabled={!ready} className="nd-press grid size-12 flex-none place-items-center rounded-[3px] bg-foreground/[.1] disabled:opacity-25"><Plus className="size-5" strokeWidth={2.75} aria-hidden /></button>
      </form>
      {which && (
        <div className="board-in">
          <b className="block pb-1.5 pt-3 text-row font-bold">What is it about?</b>
          <div className="max-h-[264px] overflow-y-auto rounded-[3px] bg-foreground/[.06]">
            {moments.map((m) => <button key={m.id} type="button" data-pick={m.id} onClick={() => onAdd(text, m.id)} className="nd-press flex min-h-11 w-full items-center border-t border-border px-3 py-1.5 text-left text-row font-semibold leading-tight first:border-t-0">{m.label}</button>)}
          </div>
        </div>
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

// ---------- how it's won ----------

/** Every way this game could be won, each drawn; the one it's on, lit, with its own settings under it. */
export function Ways({ b, pg, tap }: Part) {
  const s = b.spec;
  const ways = useMemo(
    () => C.changeStates(s, "compete", pg).filter((c) => (c.on || !c.why) && !c.coming).map((c) => ({ ...c, win: winOf(c.on ? s : C.applyChange(s, c.id, pg)) })),
    [s, pg]
  );
  const on = ways.find((c) => c.on);
  const own = (on?.controls ?? []).filter((c) => !RARER.has(`${on!.id}.${c.id}`));
  return (
    <>
      <div className="grid grid-cols-2 gap-1.5">
        {ways.map((c, i) => {
          const wide = ways.length % 2 === 1 && i === ways.length - 1;
          return (
            <button key={c.id} type="button" data-pick={c.id} aria-pressed={c.on} onClick={() => !c.on && tap({ put: c.id })} className={`nd-press flex min-w-0 items-center rounded-[4px] ${wide ? "col-span-2 justify-center gap-4 px-6 py-2.5" : "flex-col gap-2 px-2 pb-2.5 pt-3"} ${c.on ? "chosen" : "bg-foreground/[.06]"}`}>
              <span className="flex h-[52px] w-full items-center justify-center max-[359px]:[zoom:.8]"><WinArt d={c.win.draw} /></span>
              <b className={`text-center font-bold leading-tight ${wide ? "whitespace-nowrap text-row" : "text-body-small"}`}>{c.win.name}</b>
            </button>
          );
        })}
      </div>
      {on && own.length > 0 && <Levers className="mt-2">{own.map((c) => <Lever key={c.id} s={s} pg={pg} change={on.id} c={c} onSet={(v) => tap({ set: [on.id, c.id, v] })} />)}</Levers>}
    </>
  );
}

// ---------- somebody of yours is out ----------

/** What this game can do about it, each drawn. A sport's is its waivers instead. */
export function Outs({ b, pg, open, tap, facts }: Part & { facts: BoardFacts }) {
  const { words: w } = useBoard();
  const s = b.spec;
  const held = heldTo(open, "out")?.only as OutWay[] | undefined;
  const can = useMemo(() => {
    if (held) return held;
    const states = C.ROWS.flatMap((r) => C.changeStates(s, r.id, pg));
    const fits = (id: string) => { const x = states.find((st) => st.id === id); return !!x && (x.on || !x.why); };
    return [...(fits("replacements") ? ["always", ...(s.count?.start ? ["whenShort"] : [])] : []), ...(fits("refill") ? ["refill"] : []), "none"] as OutWay[];
  }, [held, s, pg]);
  const how = outWay(s);
  // The stage it fills up at, as the show says it: the one it's on, else the next to come; or halfway, where there's no merge.
  const fills = s.extras?.waivers?.from ?? C.fillsUpAt(s.span, pg);
  const stage = facts.phases?.[s.extras?.waivers?.from?.phase ?? ""] ?? facts.phases?.[pg.later?.[0]?.id ?? ""] ?? "";
  const NAMES: Record<OutWay | "windows", string> = { always: "Pick new", whenShort: "When short", windows: "At set times", refill: typeof fills?.episode === "number" ? "Halfway" : stage && stage.split(" ").length < 3 ? cap(`at ${stage}`) : "Later on", none: `Out is out` };
  const DRAW = { always: "new", whenShort: "short", windows: "new", refill: "later", none: "none" } as const;
  const ways: (OutWay | "windows")[] = how === "windows" ? [...can, "windows"] : can.includes(how) ? can : [...can, how];
  // One of theirs who's still in, for somebody else: how many each time, and how often. (Filling up comes with one.)
  const windows = s.extras?.waivers?.windows;
  const n: number = windows && (windows.schedule !== "manual" || how === "refill") ? windows.swaps : 0;
  const often = C.controlsFor(s, "waivers", pg).find((c) => c.id === "often");
  // (Never more of them than a team is.)
  const most = heldTo(open, "waivers.swaps")?.max ?? Math.min(3, Math.max(1, s.get?.each ?? 3));
  const put = (id: string, v: unknown) => tap({ set: ["waivers", id, v] });
  return (
    <>
    <Picks name={inWords("Somebody’s out", w)} cols={2} data="out" on={how} onPick={(v) => v !== "windows" && tap({ out: v })} options={ways.map((v) => ({ v, data: v, says: <b className="text-center text-row font-bold leading-tight">{NAMES[v]}</b>, art: <span className="flex h-[46px] items-center justify-center"><OutArt to={DRAW[v]} small /></span> }))} />
    {isOpen(open, "waivers.swaps") && (
      <Levers className="mt-2">
        <Frame data="waivers.swaps">
          <Label>{inWords(n > 0 && often?.value === "everyEpisode" ? "Swaps each {part}" : "Swaps", w)}</Label>
          <Stepped n={n} min={0} max={most} what="Swaps" onSet={(v) => put("swaps", v)} />
        </Frame>
        {n > 0 && how !== "refill" && often && <Lever s={s} pg={pg} change="waivers" c={often} onSet={(v) => put("often", v)} />}
      </Levers>
    )}
    </>
  );
}

// ---------- when it's due ----------

/** The ways the one that's on can stand, by what they do: open or shut before it airs; once it has, the game's own rule, open to everybody, or shut for everybody. */
const lockWays = (lock: NonNullable<BoardRun["lock"]>, sport: boolean): [LockState, string][] =>
  !lock.aired ? [["auto", "Open"], ["locked", "Shut now"]] : sport ? [] : lock.late ? [["auto", "Till they watch"], ["open", "Open to all"], ["locked", "Shut"]] : [["auto", "Shut"], ["open", "Open to all"]];
type Pace = BoardRun["pace"];
/** Whenever you get to it (each of you somewhere of their own on the season), as each of you watches, or everybody as it airs; and the one that's on now, by hand. */
export function Due({ b, open, tap, airs, help }: Part & { /** When it airs ("8 PM"). */ airs: string | null }) {
  const { p, sport, words } = useBoard();
  const { pace, lock } = b.run;
  const you = p.people[0] ?? null;
  const PACES: Record<Pace, [says: string, art: ReactNode]> = {
    own: ["At your pace", <span key="own" className="flex h-12 w-[84px] flex-col justify-center gap-1 pt-1">{([[you, 72], [null, 28]] as const).map(([who, far]) => <span key={far} className="flex items-center"><i className="h-[4px] rounded-l bg-foreground/35" style={{ width: `${far}%` }} /><Person who={who} size={20} /></span>)}</span>],
    live: ["When you watch", <span key="live" className="flex h-12 items-center gap-2 pt-1"><Person who={you} size={34} /><Tv className="size-9" strokeWidth={1.75} aria-hidden /></span>],
    strict: ["When it airs", <span key="strict" className="flex h-12 items-center pt-1">{airs ? <Num size={34}>{airs}</Num> : <Clock className="size-9" strokeWidth={1.75} aria-hidden />}</span>],
  };
  const paces = (heldTo(open, "pace")?.only as Pace[] | undefined) ?? ["live", "strict"];
  const why = help && lock ? whyOf("byhand", lock.state, words) : null;
  const ways = lock ? lockWays(lock, sport) : [];
  return (
    <>
      {!sport && isOpen(open, "pace") && (
        <Picks name="When it’s due" data="pace" on={pace} onPick={(v) => tap({ run: ["pace", v] })} options={paces.map((v) => ({ v, data: v, says: <b className={`text-center font-bold leading-tight ${paces.length > 2 ? "text-body-small" : "text-row"}`}>{PACES[v][0]}</b>, art: PACES[v][1] }))} />
      )}
      {lock && isOpen(open, "byhand") && ways.length > 1 && (
        <Levers className="mt-2">
          <Frame tall data="lock">
            <Label>{lock.says}</Label>
            <div className="mt-2.5"><Picks name={lock.says} on={lock.state} onPick={(v) => tap({ run: ["lock", v] })} options={ways.map(([v, says]) => ({ v, data: v, says }))} /></div>
            {why && <Said className="pt-3">{why}</Said>}
          </Frame>
        </Levers>
      )}
    </>
  );
}

// ---------- how long it runs ----------

const same = (a: Edge, b: Edge) => (typeof a === "object" && a ? a.phase : a) === (typeof b === "object" && b ? b.phase : b);
/** An episode by one, over the ones it can be; past the last of them, the season's end where it can run to it. */
function EpisodeStep({ label, at, nums, end, onSet, data }: { label: string; at: number; nums: number[]; end: number | null; onSet: (v: number | null) => void; data: string }) {
  const less = nums.filter((n) => n < at).at(-1);
  const more = nums.find((n) => n > at) ?? (end !== null && at < end ? null : undefined);
  if (less === undefined && more === undefined) return null;
  return (
    <Frame data={data}>
      <Label>{label}</Label>
      <span className="flex flex-none items-center gap-1">
        <Step dir={-1} off={less === undefined} what={label} onClick={() => less !== undefined && onSet(less)} />
        <output aria-label={label} className="grid w-[46px] place-items-center"><Num key={at} size={34} className="board-in text-center">{at}</Num></output>
        <Step dir={1} off={more === undefined} what={label} onClick={() => more !== undefined && onSet(more === end ? null : more)} />
      </span>
    </Frame>
  );
}
/** The usual ends drawn on the season's own line, or any episode still to come. (Where it starts is Advanced's.) */
export function Long({ b, pg, open, tap, se, facts }: Part & { se: BoardSeason; facts: BoardFacts }) {
  const { words: w } = useBoard();
  const s = b.spec;
  const to: Edge = s.span?.to ?? null;
  const stageName = (id: string) => facts.phases?.[id] ?? "the next stage";
  const first = Math.max(startOf(s) ?? se.next, Math.min(se.next, se.total));
  // To what: what the server says a running game can take, else whatever the game's own check does.
  const ends = useMemo<Edge[]>(() => {
    if (!isOpen(open, "span.to")) return [];
    const held = heldTo(open, "span.to")?.only as Edge[] | undefined;
    // (One that can still be made into anything is only offered an end it could have: a game with playoffs has to know its last ahead.)
    const could = (v: Edge) => C.check({ ...s, span: { ...s.span, to: v } }, { ...pg, had: s }).ok;
    if (held) return open["*"] ? held.filter((v) => same(v, s.span?.to ?? null) || could(v)) : held;
    const all: Edge[] = [...Array.from({ length: Math.max(0, se.total - first) }, (_, i) => first + i), ...(pg.later ?? []).slice(0, 1).map((x) => ({ phase: x.id })), null];
    return all.filter(could);
  }, [open, s, pg, se.total, first]);
  const nums = (xs: Edge[]) => xs.filter((x): x is number => typeof x === "number").sort((a, z) => a - z);
  const stages = (xs: Edge[]) => xs.filter((x): x is { phase: string } => !!x && typeof x === "object");
  const sure = facts.runs ?? null;
  const title = (name: string) => (name.split(" ").length < 3 ? `To ${name}` : `To ${name.replace(/^the /i, "")}`);
  const ways: { v: Edge; says: string; from: number; to: number }[] = [
    ...(nums(ends).includes(first) ? [{ v: first as Edge, says: `This ${w.part}`, from: first, to: first }] : []),
    ...stages(ends).map((v) => ({ v: v as Edge, says: title(stageName(v.phase)), from: 1, to: Math.min(se.total, Math.max(first, facts.at?.[v.phase] ? facts.at[v.phase] - 1 : Math.round((first + se.total) / 2))) })),
    ...(sure && nums(ends).includes(sure.regular) ? [{ v: sure.regular as Edge, says: "Regular season", from: 1, to: sure.regular }] : []),
    ...(ends.includes(null) ? [{ v: null as Edge, says: sure ? title(sure.final) : se.end ? `To the ${se.end}` : "All season", from: 1, to: se.total }] : []),
  ];
  const on = ways.find((x) => same(x.v, to));
  const last = endOf(s) ?? se.total;
  const put = (v: Edge) => tap({ span: { to: v } });
  return (
    <>
      {ways.length > 1 && (
        <div role="group" aria-label="How long" className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${ways.length === 4 ? 2 : Math.min(3, ways.length)}, minmax(0,1fr))` }}>
          {ways.map((x) => (
            <button key={x.says} type="button" data-pick={typeof x.v === "object" && x.v ? x.v.phase : (x.v ?? "end")} aria-pressed={x === on} onClick={() => x !== on && put(x.v)} className={`nd-press flex min-w-0 flex-col justify-end gap-2 rounded-[4px] px-2 pb-3 pt-2 text-center ${x === on ? "chosen" : "bg-foreground/[.06]"}`}>
              <Line se={{ total: se.total, next: 0 }} from={x.from} to={x.to} h={46} />
              <b className="text-balance text-body-small font-bold leading-tight">{x.says}</b>
            </button>
          ))}
        </div>
      )}
      <Levers className={ways.length > 1 ? "mt-2" : ""}>
        {(typeof to !== "object" || to === null) && ends.length > 1 && <EpisodeStep data="span.to" label={`Last ${w.part}`} at={last} nums={nums(ends)} end={ends.includes(null) ? se.total : null} onSet={put} />}
      </Levers>
    </>
  );
}

// ---------- who's in ----------

/** Who can come in, sides, and a start for whoever's new. */
export function WhosIn({ b, pg, open, tap, help }: Part) {
  const { words: w } = useBoard();
  const s = b.spec;
  const states = C.changeStates(s, "who", pg);
  const row = (id: string, name: string) => {
    const st = states.find((x) => x.id === id);
    if (!isOpen(open, id) || !st || (!st.on && st.why)) return null;
    return (
      <div key={id} className="border-t border-border first:border-t-0">
        <Toggle on={st.on} name={name} data={id} onClick={() => tap(st.on ? { take: [id] } : { put: id })} />
        {st.on && st.controls.filter((c) => !RARER.has(`${id}.${c.id}`)).map((c) => <Lever key={c.id} s={s} pg={pg} change={id} c={c} onSet={(v) => tap({ set: [id, c.id, v] })} />)}
      </div>
    );
  };
  const join = isOpen(open, "join.join") ? C.controlsFor(s, "join", pg)[0] : null;
  const why = help && join ? whyOf("join.join", join.value ?? join.def, w) : null;
  return (
    <Levers>
      {join && <Lever s={s} pg={pg} change="join" c={join} held={heldTo(open, "join.join")} onSet={(v) => tap({ set: ["join", "join", v] })} />}
      {why && <Said className="-mt-1 px-3.5 pb-3.5">{why}</Said>}
      {row("teams", "Teams")}
      {row("handicap", "Head start")}
    </Levers>
  );
}
