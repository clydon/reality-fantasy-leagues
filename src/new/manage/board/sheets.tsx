"use client";

// What a part opens when it's more than a row of controls (docs/design-round/game-board-shape.md): the questions a game asks, one of them, one more; how it's won; how long it runs;
// when it's due; what happens when somebody of yours is out; who can come in. The same six controls as everything else (levers.tsx), and never more than one page down.
import { useMemo, type ReactNode } from "react";
import { ArrowUpDown, ChevronRight, Clock, Minus, Plus, Quote, Shield, Trophy, Tv } from "lucide-react";
import * as C from "@/lib/game/start-gallery/index.js";
import type { PageFacts } from "@/lib/game/start-gallery/index.js";
import { askOf, endOf, startOf, winOf, type BoardFacts, type BoardSeason, type Spec } from "@/lib/game/game-board";
import { ASK_KINDS, inSight, inWords, leverKey, unusual } from "@/lib/game/game-levers";
import { heldTo, isOpen, outWay, type BoardRun, type BoardState, type Edge, type LockState, type Open, type OutWay, type Tap } from "@/lib/game/game-taps";
import { Switch } from "../../settings/controls";
import { AnswerArt, Line, OutArt, WinArt } from "./block";
import { Frame, Label, Levers, Picks, Step, Toggle } from "./controls";
import { Lever, Rest, useAdvanced } from "./levers";
import { Blank, Cast, Chips, Num, Person, someOf, Tick, useBoard, type Board } from "./kit";

/** What every sheet reads: the game as it stands with what's been tapped on it, what of it can change, and where a tap goes. */
export interface Part {
  b: BoardState;
  pg: PageFacts;
  open: Open;
  tap: (t: Tap) => void;
  /** The controls under "Advanced" at the sheet's foot, by their keys: not drawn here as well. */
  hid: ReadonlySet<string>;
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

/** Every question it asks: a tap opens it, and one more under them. Where only which ones it asks can change (a game on today's settings), each has its switch, and what else this season
 *  could ask is under its own. */
export function Questions({ b, pg, open, tap, at, onAt }: Part & { at: number | "add" | null; onAt: (to: number | "add" | null) => void }) {
  const board = useBoard();
  const s = b.spec;
  const asks: Spec[] = s.ask ?? [];
  const edits = isOpen(open, "question");
  const kinds = useMemo(() => (at === "add" ? C.questionKindsFor(pg).flatMap((k) => { const r = C.addQuestion(s, k.id, pg); return r.added && C.check(r.spec, pg).ok ? [{ id: k.id, name: k.name, index: r.index }] : []; }) : []), [at, s, pg]);
  if (at === "add")
    return (
      <div className="grid grid-cols-3 gap-1.5">
        {kinds.map((k) => (
          <button key={k.id} type="button" data-kind={k.id} onClick={() => (tap({ another: k.id }), onAt(k.index))} className="nd-press flex min-h-[88px] min-w-0 flex-col items-center justify-center gap-2 rounded-[3px] bg-foreground/[.06] px-1 py-2 text-center">
            <span className="flex h-10 items-center justify-center gap-1">{KIND_ART[k.id]?.(board) ?? words("?", 34)}</span>
            <b className="text-balance text-body-small font-bold leading-tight">{inWords(ASK_KINDS[k.id] ?? k.name, board.words)}</b>
          </button>
        ))}
      </div>
    );
  if (typeof at === "number" && asks[at]) return <OneQuestion key={at} b={b} pg={pg} tap={tap} at={at} onOut={() => onAt(null)} />;
  const row = "flex min-h-[58px] w-full items-center gap-2.5 border-t border-border px-3 py-2 text-left first:border-t-0";
  if (!edits) {
    const picks = isOpen(open, "asked");
    const all = [...asks.filter((q) => q.answer !== "ticket").map((q) => ({ q, on: true })), ...(picks ? b.offered.map((q) => ({ q, on: false })) : [])];
    const ids = asks.map((q) => q.id as string);
    return (
      <div className={`overflow-hidden rounded-[4px] ${picks ? "bg-card" : "bg-background/45"}`}>
        {all.map(({ q: raw, on }, i) => {
          const q = askOf(raw);
          const inside = (
            <>
              <span className="max-[359px]:hidden"><AnswerArt q={q} i={i} /></span>
              <span className={`min-w-0 flex-1 text-row font-semibold leading-tight ${on ? "" : "text-muted-foreground"}`}>{q.says}</span>
              <Num size={22} className={on ? "" : "text-muted-foreground"}>{q.worth}</Num>
            </>
          );
          if (!picks) return <div key={q.id} className={row}>{inside}</div>;
          // It always asks something: the last one on stays.
          const last = on && ids.length === 1;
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
        const q = askOf(raw);
        return (
          <button key={q.id} type="button" onClick={() => onAt(i)} className={`nd-press ${row}`}>
            <AnswerArt q={q} i={i} />
            <span className="min-w-0 flex-1 text-row font-semibold leading-tight">{q.says}</span>
            <Num size={22}>{q.worth}</Num>
            <ChevronRight className="-mr-1 size-4 flex-none text-muted-foreground" aria-hidden />
          </button>
        );
      })}
      {!s.card && asks.length < 12 && (
        <button type="button" data-another onClick={() => onAt("add")} className="nd-press flex min-h-[54px] w-full items-center gap-2.5 border-t border-border px-3 text-left">
          <span className="grid w-[52px] flex-none place-items-center"><Plus className="size-5" strokeWidth={2.75} aria-hidden /></span>
          <b className="text-row font-bold">Another question</b>
        </button>
      )}
    </div>
  );
}

/** One of its questions: what it asks, what it's worth, and its own controls. */
function OneQuestion({ b, pg, tap, at, onOut }: Pick<Part, "b" | "pg" | "tap"> & { at: number; onOut: () => void }) {
  const raw = b.spec.ask[at];
  const q = askOf(raw);
  const { main, more } = inSight(C.questionControls(raw, pg).filter((c) => !["each", "from", "fallback"].includes(c.id) && !(c.id === "points" && (raw.wager || raw.odds))).map((c) => ({ change: "question", c })));
  const [advanced, setAdvanced] = useAdvanced("question", more.some(unusual));
  const draw = ({ c }: (typeof main)[number]) => <Lever key={c.id} s={b.spec} pg={pg} change="question" c={c} question={at} onSet={(v) => tap({ ask: [at, c.id, v] })} />;
  return (
    <>
      <div className="mb-2 flex items-center gap-3 rounded-[4px] bg-background/45 px-3.5 py-3">
        <AnswerArt q={q} i={at} />
        <b className="min-w-0 flex-1 text-body font-bold leading-snug">{q.says}</b>
        <Num size={26}>{q.worth}</Num>
      </div>
      <Levers>{main.map(draw)}</Levers>
      {b.spec.ask.length > 1 && <TakeOut onClick={() => (tap({ drop: at }), onOut())} />}
      <Rest list={more} open={advanced} onOpen={setAdvanced} draw={draw} />
    </>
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
export function Ways({ b, pg, tap, hid }: Part) {
  const s = b.spec;
  const ways = useMemo(
    () => C.changeStates(s, "compete", pg).filter((c) => (c.on || !c.why) && !c.coming).map((c) => ({ ...c, win: winOf(c.on ? s : C.applyChange(s, c.id, pg)) })),
    [s, pg]
  );
  const on = ways.find((c) => c.on);
  const own = (on?.controls ?? []).filter((c) => !hid.has(leverKey({ change: on!.id, c })));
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
export function Outs({ b, pg, open, tap, hid, facts }: Part & { facts: BoardFacts }) {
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
  // The stage it fills up at, as the show says it: the one it's on, else the next to come.
  const stage = facts.phases?.[s.extras?.waivers?.from?.phase ?? ""] ?? facts.phases?.[pg.later?.[0]?.id ?? ""] ?? "";
  const NAMES: Record<OutWay | "windows", string> = { always: "Pick new", whenShort: "When short", windows: "At set times", refill: stage && stage.split(" ").length < 3 ? cap(`at ${stage}`) : "Later on", none: `Out is out` };
  const DRAW = { always: "new", whenShort: "short", windows: "new", refill: "later", none: "none" } as const;
  const ways: (OutWay | "windows")[] = how === "windows" ? [...can, "windows"] : can.includes(how) ? can : [...can, how];
  const own = how === "none" || how === "refill" ? null : C.controlsFor(s, "replacements", pg).find((c) => c.id === "own");
  return (
    <>
      <Picks name={inWords("Somebody’s out", w)} cols={2} data="out" on={how} onPick={(v) => v !== "windows" && tap({ out: v })} options={ways.map((v) => ({ v, data: v, says: <b className="text-center text-row font-bold leading-tight">{NAMES[v]}</b>, art: <span className="flex h-[46px] items-center justify-center"><OutArt to={DRAW[v]} small /></span> }))} />
      {own && isOpen(open, "replacements.own") && !hid.has("replacements.own") && <Levers className="mt-2"><Lever s={s} pg={pg} change="replacements" c={own} held={heldTo(open, "replacements.own")} onSet={(v) => tap({ set: ["replacements", "own", v] })} /></Levers>}
    </>
  );
}

// ---------- when it's due ----------

/** The ways the one that's on can stand, by what they do: open or shut before it airs; once it has, the game's own rule, open to everybody, or shut for everybody. */
const lockWays = (lock: NonNullable<BoardRun["lock"]>, sport: boolean): [LockState, string][] =>
  !lock.aired ? [["auto", "Open"], ["locked", "Shut now"]] : sport ? [] : lock.late ? [["auto", "Till they watch"], ["open", "Open to all"], ["locked", "Shut"]] : [["auto", "Shut"], ["open", "Open to all"]];
/** Each as they watch, or everybody as it airs; and the one that's on now, by hand. */
export function Due({ b, open, tap, airs }: Part & { /** When it airs ("8 PM"). */ airs: string | null }) {
  const { p, sport } = useBoard();
  const { pace, lock } = b.run;
  const ways = lock ? lockWays(lock, sport) : [];
  return (
    <>
      {!sport && isOpen(open, "pace") && (
        <Picks
          name="When it’s due"
          data="pace"
          on={pace === "own" ? undefined : pace}
          onPick={(v) => tap({ run: ["pace", v] })}
          options={[
            { v: "live" as const, data: "live", says: <b className="text-row font-bold">When you watch</b>, art: <span className="flex h-12 items-center gap-2 pt-1"><Person who={p.people[0] ?? null} size={34} /><Tv className="size-9" strokeWidth={1.75} aria-hidden /></span> },
            { v: "strict" as const, data: "strict", says: <b className="text-row font-bold">When it airs</b>, art: <span className="flex h-12 items-center pt-1">{airs ? <Num size={34}>{airs}</Num> : <Clock className="size-9" strokeWidth={1.75} aria-hidden />}</span> },
          ]}
        />
      )}
      {lock && isOpen(open, "lock") && ways.length > 1 && (
        <Levers className="mt-2">
          <Frame tall data="lock">
            <Label>{lock.says}</Label>
            <div className="mt-2.5"><Picks name={lock.says} on={lock.state} onPick={(v) => tap({ run: ["lock", v] })} options={ways.map(([v, says]) => ({ v, data: v, says }))} /></div>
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
/** The usual ends drawn on the season's own line, or any episode still to come; and where it starts, till it has. */
export function Long({ b, pg, open, tap, se, facts }: Part & { se: BoardSeason; facts: BoardFacts }) {
  const { words: w } = useBoard();
  const s = b.spec;
  const to: Edge = s.span?.to ?? null;
  const from: Edge = s.span?.from ?? 1;
  const stageName = (id: string) => facts.phases?.[id] ?? "the next stage";
  const first = Math.max(startOf(s) ?? se.next, Math.min(se.next, se.total));
  // To what: what the server says a running game can take, else whatever the game's own check does.
  const ends = useMemo<Edge[]>(() => {
    if (!isOpen(open, "span.to")) return [];
    const held = heldTo(open, "span.to")?.only as Edge[] | undefined;
    if (held) return held;
    const all: Edge[] = [...Array.from({ length: Math.max(0, se.total - first) }, (_, i) => first + i), ...(pg.later ?? []).slice(0, 1).map((x) => ({ phase: x.id })), null];
    return all.filter((v) => C.check({ ...s, span: { ...s.span, to: v } }, pg).ok);
  }, [open, s, pg, se.total, first]);
  const starts = isOpen(open, "span.from") ? ((heldTo(open, "span.from")?.only as Edge[] | undefined) ?? []) : [];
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
  const begin = (v: Edge) => tap({ span: { from: v } });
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
        {starts.length > 0 && typeof from === "number" && <EpisodeStep data="span.from" label={`First ${w.part}`} at={from} nums={nums(starts)} end={null} onSet={begin} />}
        {stages(starts).length > 0 && (
          <Frame tall data="starts">
            <Label>Starts</Label>
            <div className="mt-2.5">
              <Picks
                name="Starts"
                on={typeof from === "object" && from ? from.phase : "part"}
                onPick={(v) => (v === "part" ? nums(starts).length && begin(nums(starts)[0]) : begin({ phase: v }))}
                cols={stages(starts).length > 2 ? 2 : stages(starts).length + 1}
                options={[{ v: "part", says: `${cap(w.part)} ${typeof from === "number" ? from : (nums(starts)[0] ?? 1)}` }, ...stages(starts).map((x) => ({ v: x.phase, says: cap(`at ${stageName(x.phase)}`) }))]}
              />
            </div>
          </Frame>
        )}
      </Levers>
    </>
  );
}

// ---------- who's in ----------

/** Who can come in, sides, and a start for whoever's new. */
export function WhosIn({ b, pg, open, tap, hid }: Part) {
  const s = b.spec;
  const states = C.changeStates(s, "who", pg);
  const row = (id: string, name: string) => {
    const st = states.find((x) => x.id === id);
    if (!isOpen(open, id) || !st || (!st.on && st.why)) return null;
    return (
      <div key={id} className="border-t border-border first:border-t-0">
        <Toggle on={st.on} name={name} data={id} onClick={() => tap(st.on ? { take: [id] } : { put: id })} />
        {st.on && st.controls.filter((c) => !hid.has(leverKey({ change: id, c }))).map((c) => <Lever key={c.id} s={s} pg={pg} change={id} c={c} onSet={(v) => tap({ set: [id, c.id, v] })} />)}
      </div>
    );
  };
  const join = isOpen(open, "join.join") ? C.controlsFor(s, "join", pg)[0] : null;
  return (
    <Levers>
      {join && <Lever s={s} pg={pg} change="join" c={join} held={heldTo(open, "join.join")} onSet={(v) => tap({ set: ["join", "join", v] })} />}
      {row("teams", "Teams")}
      {row("handicap", "Head start")}
    </Levers>
  );
}
