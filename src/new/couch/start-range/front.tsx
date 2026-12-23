"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Avatar } from "../../ui/bars";
import { Pictogram } from "../gallery-bold/icons";
import { momentRows } from "../gallery-bold/moment-points";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { PageFacts, Spec } from "@/lib/game/start-gallery/index.js";
import type { Input, Span } from "../gallery-bold/model";
import { teamOf } from "../gallery-bold/team-control";
import type { Fact, Turn } from "./glance";
import { Facts, GroupChips, KindRow, KindTile, SayDock, Turns, Word, type FactArt, type KindGroup } from "./parts";

type GM = typeof GalleryModule;
export type RangeWay = "a" | "b" | "c";

/** Which of the three ways this phone shows (while they're being picked between). */
export function rangeWay(): RangeWay {
  try {
    const w = window.localStorage.getItem("gys_range");
    return w === "b" || w === "c" ? w : "a";
  } catch {
    return "a";
  }
}

/** The facts drawn, where a drawing says it: who's in it, how many of the season's episodes, how you each go, the points from best to worst. */
export function factArt(gm: GM, g: { spec: Spec; span: Span; bots: { n: number } | null }, input: Input, pg: PageFacts, own: boolean): FactArt {
  const kind = gm.kindOf(g.spec);
  const people = (g.spec as { extras?: { join?: string } }).extras?.join === "locked" ? input.marks.filter((m) => m.you) : input.marks;
  const from = typeof g.span.from === "number" ? g.span.from : input.from;
  const total = input.total ?? Math.max(from, ...input.listed.map((e) => e.number));
  const to = typeof g.span.to === "number" ? g.span.to : total;
  const eps = total <= 1 ? [] : Array.from({ length: Math.min(total, 30) }, (_, i) => i + 1);
  const icon = (id: string, dim = false) => <Pictogram id={id} className={`size-[22px] ${dim ? "opacity-35" : ""}`} />;
  const change = (row: string) => gm.changeStates(g.spec, row, pg).find((c) => c.on && c.id !== "nobets");
  const t = kind === "draft" ? teamOf(g.spec) : null;
  const rows = momentRows(gm, g.spec, pg).filter((r) => r.points);
  const top = Math.max(1, ...rows.map((r) => Math.abs(r.points)));
  return {
    who: (
      <span className="flex gap-[2px]">
        {people.slice(0, 3).map((m) => (
          <Avatar key={m.userId} id={m.userId} name={m.name} size={18} />
        ))}
        {g.bots && <Avatar id="bot-1" name="Bot" size={18} bot />}
      </span>
    ),
    length: (
      <span className="flex items-end gap-[2px]">
        {eps.map((e) => (
          <i key={e} className={`rounded-[1px] ${e >= from && e <= to ? "h-4 bg-foreground" : "h-2 bg-foreground/25"}`} style={{ width: eps.length > 16 ? 2 : 3 }} />
        ))}
      </span>
    ),
    pace: (
      <span className="flex flex-col gap-[3px]">
        {(own ? [8, 22, 14] : [16, 16, 16]).map((w, i) => (
          <span key={i} className="flex h-[4px] w-7 items-center">
            <i className="h-[2px] bg-foreground/35" style={{ width: w - 4 }} />
            <i className="size-[5px] rounded-full bg-foreground" />
          </span>
        ))}
      </span>
    ),
    team: t ? (
      <span className="flex gap-[2px]">
        {Array.from({ length: Math.min(t.each, 8) }, (_, i) => (
          <i key={i} className={`h-4 rounded-[2px] ${i < t.n ? "bg-foreground" : "bg-foreground/25"}`} style={{ width: t.each > 5 ? 5 : 8 }} />
        ))}
      </span>
    ) : null,
    scoring:
      rows.length > 1 ? (
        <span className="flex h-5 items-center gap-[1.5px]">
          {rows.slice(0, 14).map((r) => (
            <i key={r.id} className={`w-[3px] ${r.points > 0 ? "bg-foreground" : "bg-live"}`} style={{ height: Math.max(3, (Math.abs(r.points) / top) * 18) }} />
          ))}
        </span>
      ) : (
        icon("star")
      ),
    "You get them": icon("order"),
    [`Each ${input.ep}`]: kind === "pick" ? icon("target") : icon("sheet"),
    "You answer": icon("sheet"),
    "Right is worth": icon("star"),
    compete: icon(change("compete")?.icon ?? "trophy"),
    bets: icon(change("bets")?.icon ?? "coin", !change("bets")),
    twists: icon(change("twists")?.icon ?? "dice", !change("twists")),
  };
}

const WINNER: Record<string, string> = { "Head to head": "The best record head to head", Knockouts: "The last one left", "Race to a target": "The first to the target", Together: "All of you, or the show," };
/** The game said in a sentence, each part that can change a word to tap (way C). */
function Sentence({ kind, facts, ep, from, open, onOpen, changed }: { kind: string; facts: Fact[]; ep: string; from: string; open: string | null; onOpen: (id: string | null) => void; changed: Set<string> }) {
  const f = (label: string) => facts.find((x) => x.label === label) ?? facts.find((x) => x.id === label);
  const low = (s: string) => s.replace(/^./, (c) => c.toLowerCase());
  // (`after`: the comma or full stop that follows, held to the word so it never starts a line.)
  const word = (id: string, say: (v: string) => string = (v) => v, after = "") => {
    const x = f(id);
    if (!x) return null;
    const said = say(x.value);
    return (
      <Word after={after} id={x.id} open={open === x.label} onOpen={() => onOpen(open === x.label ? null : x.label)} changed={changed.has(x.id)}>
        {said}
      </Word>
    );
  };
  const who = word("who", kind === "pick" ? low : undefined);
  // Who wins, as the sentence needs it: a way of winning that names nobody says who that is.
  const wins = <>{word("compete", (v) => WINNER[v] ?? v)} wins.</>;
  const run = (
    <>
      {from} {word("length", low, ",")} {word("pace", (v) => (v === "Together" ? "together" : "at your own pace"), ".")}
    </>
  );
  const extra = (
    <>
      {f("bets") && word("bets", (v) => (v === "None" ? "No bets" : v), f("twists") ? ", " : ".")}
      {f("twists") && word("twists", (v) => (v === "None" ? (f("bets") ? "no twists" : "No twists") : v), ".")}
    </>
  );
  return (
    <p data-range-sentence data-shape={kind} className="text-[17px] font-medium leading-[1.85] text-foreground/75 [&_button]:text-foreground">
      {kind === "draft" ? (
        <>
          {who} {f("team") && <>pick {word("team", (v) => v, ",")}</>} {word("You get them", low, ".")} {wins} {run} {f("scoring") && <>A moment’s worth {word("scoring", (v) => v, ".")}</>} {extra}
        </>
      ) : kind === "pick" ? (
        <>
          {f(`Each ${ep}`) && <>Each {ep}, </>}
          {who} get {word(`Each ${ep}`, (v) => v, ".")} {wins} {run} {extra}
        </>
      ) : (
        <>
          {who} answer {word("play")}
          {f("Right is worth") && <>, {word("Right is worth")} for a right one</>}. {wins} {run} {extra}
        </>
      )}
    </p>
  );
}

export interface RangeProps {
  way: RangeWay;
  groups: KindGroup[];
  /** The kind that's up. */
  kind: string | null;
  onKind: (id: string) => void;
  /** Way B: a kind's own screen (its card, its facts, what it could become). */
  onOpenKind: (id: string) => void;
  /** The game that's up: its question and the faces that start it. */
  card: ReactNode;
  /** What kind of thing it is, for the sentence ("draft", "pick", "questions"). */
  shape: string;
  /** A sport's own sentence (way C): words as they are, and the ones to tap. */
  sentence?: (string | { id: string; text: string; after?: string })[] | null;
  facts: Fact[];
  art: FactArt;
  changed: Set<string>;
  turns: Turn[];
  onTurn: (id: string) => void;
  /** A fact opened: what changes it. */
  drawer: (id: string) => ReactNode;
  ep: string;
  from: string;
  onSay: () => void;
  /** Way B's kind opened: no catalogue under it. */
  alone?: boolean;
}

/** A game's facts and what it could become, under whatever starts it. */
function Under(p: RangeProps & { wrap?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const at = p.facts.find((f) => f.label === open);
  return (
    <>
      <Facts facts={p.facts} art={p.art} open={at ? open : null} onOpen={setOpen} changed={p.changed}>
        {at ? p.drawer(at.id) : null}
      </Facts>
      <div className="mt-4">
        <Turns turns={p.turns} onTurn={p.onTurn} wrap={p.wrap} />
      </div>
    </>
  );
}

export function RangeFront(p: RangeProps) {
  const mine = p.groups.find((g) => g.kinds.some((k) => k.id === p.kind))?.id ?? p.groups[0]?.id ?? null;
  // The group shown: the game's own until another's tapped.
  const [picked, setPicked] = useState<{ group: string; kind: string | null } | null>(null);
  const group = picked && picked.kind === p.kind ? picked.group : mine;
  const kinds = useMemo(() => p.groups.find((g) => g.id === group)?.kinds ?? [], [p.groups, group]);
  const [open, setOpen] = useState<string | null>(null);
  const strip = (
    <>
      <GroupChips groups={p.groups} value={group} onPick={(g) => setPicked({ group: g, kind: p.kind })} />
      <div className="mt-2">
        <KindRow kinds={kinds} chosen={p.kind} onPick={p.onKind} />
      </div>
    </>
  );
  if (p.alone)
    return (
      <div data-range-front="kind" className="flex flex-col">
        {p.card}
        <div className="mt-4">
          <Under {...p} wrap />
        </div>
      </div>
    );
  if (p.way === "a")
    return (
      <div data-range-front="a" className="flex flex-col">
        {strip}
        <div className="mt-4">{p.card}</div>
        <div className="mt-4">
          <Under {...p} />
        </div>
      </div>
    );
  if (p.way === "b")
    return (
      <div data-range-front="b" className="flex flex-col">
        <SayDock onSay={p.onSay}>Say the game you want</SayDock>
        <div className="mt-4">{p.card}</div>
        <p data-range-line className="mt-2 text-body-small leading-snug text-muted-foreground">
          {p.facts
            .filter((f) => !f.plain && (p.sentence !== undefined ? ["part", "worth", "lock"] : ["compete", "length", "pace"]).includes(f.id))
            .map((f) => (f.id === "pace" ? (f.value === "Together" ? "together" : "at your own pace") : f.id === "lock" ? `picks lock ${f.value.toLowerCase()}` : f.value))
            .join(" · ")}
          <button type="button" data-range-change onClick={() => p.kind && p.onOpenKind(p.kind)} className="ml-1.5 min-h-8 font-semibold text-foreground underline decoration-1 underline-offset-[3px]">
            Change it
          </button>
        </p>
        {p.groups.map((g) => (
          <section key={g.id} aria-labelledby={`range-${g.id}`} className="mt-5">
            <h4 id={`range-${g.id}`} className="mb-2 flex items-baseline gap-2 text-body font-bold">
              {g.name}
              <span className="type-num text-body font-semibold text-muted-foreground">{g.kinds.length}</span>
            </h4>
            <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
              {g.kinds.map((k) => (
                <KindTile key={k.id} k={k} onPick={() => p.onOpenKind(k.id)} className="w-[110px] flex-none" />
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  const at = p.facts.find((f) => f.label === open);
  return (
    <div data-range-front="c" className="flex flex-col">
      {p.sentence ? (
        <p data-range-sentence className="text-[17px] font-medium leading-[1.85] text-foreground/75 [&_button]:text-foreground">
          {p.sentence.map((x, i) => {
            if (typeof x === "string") return x;
            const label = p.facts.find((f) => f.id === x.id)?.label ?? x.id;
            return (
              <Word key={i} after={x.after} id={x.id} open={open === label} onOpen={() => setOpen(open === label ? null : label)} changed={p.changed.has(x.id)}>
                {x.text}
              </Word>
            );
          })}
        </p>
      ) : (
      <Sentence kind={p.shape} facts={p.facts} ep={p.ep} from={p.from} open={at ? open : null} onOpen={setOpen} changed={p.changed} />
      )}
      {at && (
        <div data-range-open={at.id} className="mt-2 rounded-[4px] bg-secondary p-3 animate-in fade-in slide-in-from-top-1 duration-200 motion-reduce:animate-none">
          {p.drawer(at.id)}
        </div>
      )}
      <div className="mt-3">{p.card}</div>
      <div className="mt-4">
        <Turns turns={p.turns} onTurn={p.onTurn} />
      </div>
      <h4 className="mb-2 mt-5 text-row font-bold">Or play something else</h4>
      {strip}
    </div>
  );
}
