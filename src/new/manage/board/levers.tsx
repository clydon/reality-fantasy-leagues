"use client";

// What changes a part of a game (docs/design-round/game-board-shape.md). The catalogue says what can be set and to what (start-gallery's changes and their controls, reachOf); this draws
// it, six ways and no more, chosen by the kind of value, whatever the game:
//   a count     that many of the thing, and minus and plus           a choice    each way as a picture, side by side
//   an amount   the numbers themselves, and one of your own          on or off   a switch
//   when        a place on the season's line (sheets.tsx)            what it's worth  its own page (Scoring)
// What's more than one thing at once (a lineup's places, which episodes, who's ticked) is lists.tsx's. Nothing here is written for one game. No name is longer than three words (game-levers.ts), and nothing explains itself. A new kind of value is one more way in `Lever`, by its `kind`.
//
// It brings the catalogue with it, so it comes with the sheets (sheet.tsx) and never with the page.
import { useMemo, useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown, EyeOff, Lock, Pencil } from "lucide-react";
import * as C from "@/lib/game/start-gallery/index.js";
import type { Control, PageFacts, Reach } from "@/lib/game/start-gallery/index.js";
import type { Spec } from "@/lib/game/game-board";
import { optionOf, sayOf, valueOf } from "@/lib/game/game-levers";
import type { Held } from "@/lib/game/game-taps";
import { Owned } from "./block";
import { Frame, Label, Step, Stepped, Toggle } from "./controls";
import { Cast, Heart, Icon, Num, Person, someOf, Tick, useBoard, type Board } from "./kit";
import { Amounts, Counts, SeasonPick, Ticks, When, Word, Words } from "./lists";

// ---------- a choice, drawn ----------

const Box = ({ children }: { children: ReactNode }) => <span className="flex h-[46px] items-center justify-center gap-1">{children}</span>;
const Then = () => <ArrowRight className="size-3.5" aria-hidden />;
/** A choice as a picture, where one says it before the word does. Whoever's in it is anybody still in, or a blank where the picture says something of them. */
const DRAWN: Record<string, (b: Board) => ReactNode> = {
  "size.plays.start": (b) => <Box><Some b={b} i={0} /><Some b={b} i={1} /><i className="h-7 w-[2px] -skew-x-12 bg-edge/60" /><Cast face={someOf(b, 4)} w={17} h={21} className="self-end opacity-80" /></Box>,
  "size.plays.best": () => <Box>{[0, 1, 2].map((i) => <span key={i} className="relative"><Cast face={null} w={24} h={30} />{i < 2 && <span className="absolute -right-1 -top-1.5"><Tick size={13} /></span>}</span>)}</Box>,
  "size.plays.all": (b) => <Box>{[0, 1, 4].map((i) => <Some key={i} b={b} i={i} />)}</Box>,
  "draft.own.shared": () => <Box><Owned shared size={40} /></Box>,
  "draft.own.exclusive": () => <Box><Owned shared={false} size={40} /></Box>,
  "draft.order.snake": (b) => <Box>{[0, 1, 2].map((i) => <span key={i} className="flex flex-col items-center gap-0.5"><Num size={12}>{i + 1}</Num><Person who={(b.p.order && b.p.people.find((x) => x.id === b.p.order?.[i])) || null} size={20} /></span>)}</Box>,
  "draft.order.blind": () => <Box><EyeOff className="size-8" aria-hidden /></Box>,
  "draft.order.draw": () => <Box><Icon id="hat" size={32} /></Box>,
  "draft.order.auction": () => <Box><Num size={28}>$</Num></Box>,
  "stats.preset.standard": () => <Box><Num size={30} className="text-muted-foreground">0</Num></Box>,
  "stats.preset.half": () => <Box><Num size={30}>+0.5</Num></Box>,
  "stats.preset.ppr": () => <Box><Num size={30}>+1</Num></Box>,
  "stats.preset.own": () => <Box><Pencil className="size-6" strokeWidth={2.5} aria-hidden /></Box>,
  "what.by.moments": () => <Box><Num size={26}>+3.5</Num></Box>,
  "what.by.place": (b) => <Box><span className="flex w-16 items-center"><i className="h-[4px] flex-1 rounded-l bg-foreground/35" /><Some b={b} i={0} /></span></Box>,
  "repeat.repeat.cycle": (b) => <Box>{[2, 5].map((i) => <Some key={i} b={b} i={i} small />)}<Then /><Some b={b} i={2} small /></Box>,
  "repeat.repeat.never": (b) => <Box><Some b={b} i={2} /><Then /><Cast face={null} w={24} h={30} out /></Box>,
  "repeat.repeat.any": (b) => <Box>{[0, 1, 2].map((i) => <Some key={i} b={b} i={2} />)}</Box>,
  "pickmeans.means.staysIn": () => <Box><Cast face={null} w={24} h={30} /><Tick size={18} /></Box>,
  "pickmeans.means.scores": () => <Box><Cast face={null} w={24} h={30} /><Num size={22}>+</Num></Box>,
  "pickmeans.means.points": () => <Box><Cast face={null} w={24} h={30} /><Num size={20}>8.5</Num></Box>,
  "coop.saves.one": (b) => <Box>{[0, 1, 2].map((i) => <Person key={i} who={b.p.people[i] ?? null} size={i ? 20 : 26} dim={i > 0} />)}</Box>,
  "coop.saves.most": (b) => <Box>{[0, 1, 2].map((i) => <Person key={i} who={b.p.people[i] ?? null} size={i > 1 ? 20 : 24} dim={i > 1} />)}</Box>,
  "coop.saves.all": (b) => <Box>{[0, 1, 2].map((i) => <Person key={i} who={b.p.people[i] ?? null} size={24} />)}</Box>,
  "join.join.open": () => <Box><Person who={null} size={30} /><Tick size={18} /></Box>,
  "join.join.ask": () => <Box><Person who={null} size={30} /><Num size={26}>?</Num></Box>,
  "join.join.locked": () => <Box><Lock className="size-7" aria-hidden /></Box>,
  "matchups.odd.median": () => <Box><span className="flex items-end gap-1">{[34, 22, 12].map((h, i) => <i key={h} className={`w-3 rounded-[2px] ${i === 1 ? "bg-foreground/80" : "bg-foreground/25"}`} style={{ height: h }} />)}</span></Box>,
  "matchups.odd.bye": (b) => <Box><Person who={b.p.people[0] ?? null} size={28} dim /></Box>,
};
const Some = ({ b, i, small = false }: { b: Board; i: number; /** Four things in a row have to fit a third of a small phone. */ small?: boolean }) => <Cast face={someOf(b, i)} w={small ? 18 : 24} h={small ? 23 : 30} />;

// ---------- an amount ----------

/** A count nobody would tap up one by one is offered as amounts. */
const AMOUNTS: Record<string, number[]> = { "host.closes": [2, 12, 24, 48], "toptwist.closes": [0, 2, 12, 24], "standing.cost": [0, 2, 5, 10] };
const said = (n: number) => n.toLocaleString("en-US");
/** A sensible step for an amount of this size: ones to twenty, then fives, tens, fifties, hundreds. */
const stepFor = (n: number, step: number) => (step < 1 ? step : n < 20 ? 1 : n < 50 ? 5 : n < 200 ? 10 : n < 1000 ? 50 : 100);

/** An amount of your own, between the least and the most this game can have. `line`: an over/under's, always a half. */
function OwnAmount({ v, other, x, onSet, line = false }: { v: number; other: { min: number; max: number; step: number }; x: string; onSet: (n: number) => void; line?: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const hold = (n: number) => Math.min(other.max, Math.max(other.min, Math.round(n / other.step) * other.step));
  const by = line ? (v < 20 ? 1 : v < 100 ? 5 : 10) : stepFor(v, other.step);
  const up = line ? Math.min(other.max, v + by) : hold(v < other.min ? other.min : Math.floor(v / by) * by + by);
  const down = line ? Math.max(other.min, v - by) : hold(Math.ceil(v / by) * by - by);
  return (
    <div className="board-in mt-1.5 flex items-center justify-between gap-1.5 rounded-[3px] bg-foreground/[.06] p-1.5">
      <Step dir={-1} off={v <= other.min} what={x} onClick={() => onSet(down)} />
      <span className="flex min-w-0 flex-1 flex-col items-center">
        <input
          inputMode={other.step < 1 ? "decimal" : "numeric"}
          aria-label={x}
          value={text ?? said(v)}
          onFocus={(e) => (setText(String(v)), e.target.select())}
          onChange={(e) => setText(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))}
          onBlur={() => (text && Number.isFinite(Number(text)) && onSet(hold(Number(text))), setText(null))}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className="type-num w-full min-w-0 bg-transparent text-center leading-none outline-none"
          style={{ fontSize: 30 }}
        />
        {text !== null && <small className="text-badge font-semibold text-muted-foreground">{`${said(other.min)} to ${said(other.max)}`}</small>}
      </span>
      <Step dir={1} off={v >= other.max} what={x} onClick={() => onSet(up)} />
    </div>
  );
}

// ---------- one thing that can be set ----------

/** The kinds that are drawn as a list, not as one value. */
const LISTS: ReadonlySet<Control["kind"]> = new Set(["counts", "amounts", "checklist", "part", "parts", "when", "texts", "text"]);

/** How far something goes, and of that only what it's held to: no less than so much, and of a list of the season's parts only these to put in or take out. */
function narrowed(reach: Reach, held: Held, v: unknown): Reach {
  const low = held.min ?? -Infinity;
  const is = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
  const can = (x: unknown) => !held.parts || held.parts.some((y) => is(x, y));
  return {
    ...reach,
    ...(reach.min !== undefined ? { min: Math.max(reach.min, low) } : {}),
    ...(reach.options ? { options: reach.options.filter(([o]) => typeof o !== "number" || o >= low) } : {}),
    ...(reach.other ? { other: { ...reach.other, min: Math.max(reach.other.min, low) } } : {}),
    ...(held.parts ? { only: (reach.only ?? []).filter(can), stuck: (Array.isArray(v) ? v : []).filter((x) => !can(x)) } : {}),
  };
}

/** Drawn by the kind of thing it is, and offered only at what this game can really have: the catalogue's own reach (reachOf), or what the server holds it to (`held`). Null where there's
 *  nothing to choose. `alone`: the only one in its sheet, whose title has said its name. `question`: one of the game's questions' own, by its place. */
export function Lever({ s, pg, change, c, onSet, held = null, fixed = false, moved = 0, question = null, alone = false, bare = false }: { s: Spec; pg: PageFacts; change: string; c: Control; onSet: (v: unknown) => void; held?: Held | null; fixed?: boolean; moved?: number; question?: number | null; alone?: boolean; /** Only what changes it, under a row that's said its name and how it's set (advanced.tsx): no picture, no line of its own. */ bare?: boolean }) {
  const board = useBoard();
  const [own, setOwn] = useState(false);
  const key = `${change}.${c.id}`;
  const name = sayOf(change, c, board.words, s);
  const v = c.value ?? c.def;
  // Held, and no further: as far as the catalogue goes, and of that only so much (a game that's on: what's still to come, no less than somebody has bet).
  const narrows = !!held && !held.only && (held.parts !== undefined || held.max === undefined);
  const full = useMemo(() => (fixed || (held && !narrows) ? null : question !== null ? C.reachOfQuestion(s, question, c.id, pg) : C.reachOf(s, change, c.id, pg)), [s, change, c.id, pg, fixed, held, narrows, question]);
  const reach = useMemo(() => (full && narrows ? narrowed(full, held!, v) : full), [full, narrows, held, v]);
  if (fixed) {
    const words = valueOf({ change, c }, board.words);
    if (!words) return null;
    return (
      <Frame data={key}>
        <Label fixed>{name}</Label>
        {/^[\d.,×$½]+$/.test(words) ? <Num size={28}>{words}</Num> : <b className="max-w-[58%] flex-none text-right text-row font-bold">{words}</b>}
      </Frame>
    );
  }
  const presets = AMOUNTS[key];
  const [min, max, say] = held && !narrows ? [held.min, held.max, held.say ?? null] : [reach?.min, reach?.max, reach?.say ?? null];
  if (c.kind === "stepper" && !presets) {
    const n = Number(v);
    const [low, high] = [min ?? n, max ?? n];
    if (low >= high) return null;
    if (bare) return <div data-lever={key} className="flex justify-center"><Stepped n={n} min={low} max={high} what={name} onSet={onSet} /></div>;
    if (high - low > 60)
      return (
        <Frame tall moved={moved} data={key}>
          <Label>{name}</Label>
          <OwnAmount v={n} other={{ min: low, max: high, step: c.id === "line" ? 0.5 : 1 }} x={name} onSet={onSet} line={c.id === "line"} />
        </Frame>
      );
    return (
      <Frame moved={moved} data={key}>
        <Label say={n >= high ? say : null}>{name}</Label>
        {/lives$/.test(c.id) && <span className="flex flex-none gap-0.5 max-[359px]:hidden">{Array.from({ length: high }, (_, i) => <Heart key={i} size={20} on={i < n} />)}</span>}
        <Stepped n={n} min={low} max={high} what={name} onSet={onSet} />
      </Frame>
    );
  }
  // (One that can only be as it is isn't a switch.)
  if (c.kind === "switch" || (c.options?.length === 2 && c.options.every(([o]) => typeof o === "boolean"))) return !held && (!reach || (reach.options && reach.options.length < 2)) ? null : <Toggle on={!!v} name={name} moved={moved} data={key} onClick={() => onSet(!v)} />;
  // More than one thing at once, or its own words: under its name, as wide as the sheet; under a row that's said its name, by itself.
  const list = () => {
    const it = { change, c, name, onSet, reach: { ...(reach ?? {}), ...(held?.only ? { only: [...held.only] } : {}) } };
    switch (c.kind) {
      case "counts": return it.reach.rows?.length ? <Counts {...it} /> : null;
      case "amounts": return it.reach.rows?.length ? <Amounts {...it} /> : null;
      case "checklist": return (it.reach.options?.length ?? 0) > 1 ? <Ticks {...it} /> : null;
      case "part": return (it.reach.only?.length ?? 0) > 1 ? <SeasonPick {...it} total={pg.line?.total ?? null} /> : null;
      case "parts": return it.reach.only?.length ? <SeasonPick {...it} many total={pg.line?.total ?? null} /> : null;
      case "when": return <When {...it} says={valueOf({ change, c }, board.words)} />;
      case "texts": return <Words {...it} />;
      case "text": return <Word name={name} value={String(v ?? "")} most={c.max} placeholder={String(c.def ?? "")} onSet={(t) => onSet(t || c.def)} />;
    }
  };
  if (LISTS.has(c.kind)) {
    const it = list();
    // A long list is shut under how it's set, as one of many is.
    if (it && !bare && c.kind === "checklist" && (reach?.options?.length ?? 0) > 8) return <Folded name={name} value={valueOf({ change, c }, board.words)} moved={moved} data={key}>{it}</Folded>;
    return !it ? null : bare ? <div data-lever={key}>{it}</div> : (
      <Frame tall moved={moved} data={key}>
        {!alone && <Label>{name}</Label>}
        <div className={alone ? "mt-0.5" : "mt-2.5"}>{it}</div>
      </Frame>
    );
  }
  // An amount: the numbers, and one of your own. A choice: each way drawn, where it can be.
  let options = (held && !narrows ? (c.options ?? []).filter(([o]) => !held.only || held.only.includes(o)).map(([o, w]) => [o, w]) : (reach?.options ?? [])) as [unknown, string][];
  let other = reach?.other ?? null;
  if (presets && min != null && max != null) {
    options = presets.filter((n) => n >= min && n <= max).map((n) => [n, String(n)]);
    other = { min, max, step: 1 };
  }
  const amounts = !!presets || c.kind === "chips";
  const listed = options.some(([o]) => o === v);
  if (options.length + (other ? 1 : 0) < 2) return null;
  const wordsOf = (o: unknown, long: string) => optionOf(change, c.id, o, typeof o === "number" && amounts ? long.replace(/^(\d+)$/, (n) => said(Number(n))) : long, board.words);
  if (!amounts && options.length > 6) return <Many name={name} v={v} options={options.map(([o, long]) => [o, wordsOf(o, long)])} onSet={onSet} moved={moved} data={key} />;
  const mine = !!other && typeof v === "number" && (own || !listed);
  const cells = options.length + (other ? 1 : 0);
  if (bare) {
    const all = options.map(([o, long]) => [o, wordsOf(o, long)] as const);
    const cols = all.some(([, t]) => t.length > 13) ? (cells === 3 ? 1 : 2) : Math.min(cells, 4);
    const chip = (on: boolean) => `nd-press flex min-h-11 min-w-0 items-center justify-center rounded-[3px] px-2 text-center text-body-small font-bold leading-tight ${on ? "chosen" : "bg-foreground/[.07]"}`;
    return (
      <div data-lever={key}>
        <div role="group" aria-label={name} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {all.map(([o, words]) => <button key={String(o)} type="button" data-pick={String(o)} aria-pressed={o === v && !mine} onClick={() => (setOwn(false), o !== v && onSet(o))} className={chip(o === v && !mine)}>{words}</button>)}
          {other && <button type="button" aria-pressed={mine} aria-label={`${name}: your own`} onClick={() => setOwn(true)} className={chip(mine)}><Pencil className="size-4.5" aria-hidden /></button>}
        </div>
        {mine && other && <OwnAmount v={v as number} other={other} x={name} onSet={onSet} />}
      </div>
    );
  }
  return (
    <Frame tall moved={moved} data={key}>
      {name && !alone && <Label>{name}</Label>}
      <div role="group" aria-label={name} className={`${name && !alone ? "mt-2.5" : "mt-0.5"} grid gap-1.5`} style={{ gridTemplateColumns: `repeat(${cells > 5 ? 3 : cells}, minmax(0, 1fr))` }}>
        {options.map(([o, long]) => {
          const on = o === v && !mine;
          const art = DRAWN[`${key}.${String(o)}`]?.(board);
          const words = wordsOf(o, long);
          return (
            <button key={String(o)} type="button" data-pick={String(o)} aria-pressed={on} onClick={() => (setOwn(false), o !== v && onSet(o))} className={`nd-press flex min-w-0 flex-col items-center justify-center rounded-[3px] px-1 text-center ${art ? "min-h-[86px] gap-1.5 py-2" : "min-h-[52px] py-1.5"} ${on ? "chosen" : "bg-foreground/[.06]"}`}>
              {art}
              {amounts && /^[×x$+\d.,½]+$/.test(words) ? <Num size={cells > 4 ? 22 : 26}>{words}</Num> : <b className="text-balance text-body-small font-bold leading-tight">{words}</b>}
            </button>
          );
        })}
        {other && (
          <button type="button" aria-pressed={mine} aria-label={`${name}: your own`} onClick={() => setOwn(true)} className={`nd-press grid min-h-[52px] min-w-0 place-items-center rounded-[3px] ${mine ? "chosen" : "bg-foreground/[.06]"}`}>
            <Pencil className="size-5" aria-hidden />
          </button>
        )}
      </div>
      {mine && other && <OwnAmount v={v as number} other={other} x={name} onSet={onSet} />}
    </Frame>
  );
}
/** How it's set, and what sets it under that once it's tapped. */
function Folded({ name, value, moved, data, children }: { name: string; value: string; moved: number; data: string; children: ReactNode | ((shut: () => void) => ReactNode) }) {
  const [open, setOpen] = useState(false);
  return (
    <Frame tall moved={moved} data={data}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="-my-1.5 flex min-h-11 w-full items-center gap-3 text-left">
        <Label>{name}</Label>
        <b className="max-w-[58%] text-right text-row font-bold leading-tight text-muted-foreground">{value}</b>
        <ChevronDown className={`-mr-1 size-4 flex-none text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2.75} aria-hidden />
      </button>
      {open && <div className="board-in mt-2">{typeof children === "function" ? children(() => setOpen(false)) : children}</div>}
    </Frame>
  );
}
/** One of many (which moment a question counts): every way there is, and shut again once one's tapped. */
const Many = ({ name, v, options, onSet, moved, data }: { name: string; v: unknown; options: [unknown, string][]; onSet: (v: unknown) => void; moved: number; data: string }) => (
  <Folded name={name} value={options.find(([o]) => o === v)?.[1] ?? ""} moved={moved} data={data}>
    {(shut) => (
      <div className="max-h-[264px] overflow-y-auto rounded-[3px] bg-foreground/[.06]">
        {options.map(([o, words]) => (
          <button key={String(o)} type="button" data-pick={String(o)} aria-pressed={o === v} onClick={() => (o !== v && onSet(o), shut())} className={`flex min-h-11 w-full items-center border-t border-border px-3 py-1.5 text-left text-row font-semibold leading-tight first:border-t-0 ${o === v ? "chosen" : ""}`}>
            {words}
          </button>
        ))}
      </div>
    )}
  </Folded>
);
