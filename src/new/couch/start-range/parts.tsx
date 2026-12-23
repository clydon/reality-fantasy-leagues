"use client";

import { Fragment, useEffect, useRef, type ReactNode } from "react";
import { Check, Sparkles } from "lucide-react";
import { Pictogram } from "../gallery-bold/icons";
import { FOCUS, PICKED } from "../gallery-bold/parts";
import type { Fact, Turn } from "./glance";
import { KindPic } from "./kind-pic";

// Start a game's range, drawn (docs/design-round/start-range-shape.md): the groups with how many are in each, a row or a page of kinds as
// pictures, a game's facts in one block that opens under itself, what it could become, and saying your own.

export interface Kind {
  id: string;
  name: string;
  line: string;
  /** Its picture, where it isn't the catalog's (a sport's square drawn from tonight's game). */
  pic?: ReactNode;
  icon?: string;
}
export interface KindGroup {
  id: string;
  name: string;
  kinds: Kind[];
}

/** The groups, each with its number: a tap shows that one's. */
export function GroupChips({ groups, value, onPick }: { groups: KindGroup[]; value: string | null; onPick: (id: string) => void }) {
  return (
    <div role="tablist" aria-label="Kinds of game" data-range-groups className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
      {groups.map((g) => (
        <button key={g.id} type="button" role="tab" aria-selected={g.id === value} data-range-group={g.id} onClick={() => onPick(g.id)} className={`nd-press flex h-11 flex-none items-center gap-1.5 whitespace-nowrap rounded-[4px] px-3 text-row font-bold ${FOCUS} ${g.id === value ? PICKED : "bg-secondary"}`}>
          {g.name}
          <span className="type-num text-row font-semibold text-muted-foreground">{g.kinds.length}</span>
        </button>
      ))}
    </div>
  );
}

/** One kind: its picture, its name and what you do. */
export function KindTile({ k, on = false, onPick, className = "" }: { k: Kind; on?: boolean; onPick: () => void; className?: string }) {
  return (
    <button
      type="button"
      data-range-kind={k.id}
      aria-pressed={on}
      aria-label={`${k.name}: ${k.line}`}
      onClick={onPick}
      className={`nd-press flex min-w-0 flex-col items-stretch rounded-[4px] px-1 pb-1.5 pt-2 text-center ${FOCUS} ${on ? PICKED : "bg-secondary"} ${className}`}
    >
      {k.pic ? <span className="flex h-[52px] items-center justify-center">{k.pic}</span> : <KindPic id={k.id} icon={k.icon} />}
      <b className="mt-1.5 block text-balance text-[14px] font-extrabold leading-[1.15]">{k.name}</b>
      <span className="mt-[2px] block text-[12px] leading-[1.25] text-muted-foreground">{k.line}</span>
    </button>
  );
}

/** A group's kinds in a row that runs off the edge: there's always more of it to see. */
export function KindRow({ kinds, chosen, onPick }: { kinds: Kind[]; chosen: string | null; onPick: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (el && ref.current) ref.current.scrollTo({ left: Math.max(0, el.offsetLeft - 16), behavior: "smooth" });
  }, [chosen, kinds]);
  return (
    <div ref={ref} data-range-row className="relative -mx-4 flex snap-x snap-proximity scroll-px-4 gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
      {kinds.map((k) => (
        <KindTile key={k.id} k={k} on={k.id === chosen} onPick={() => onPick(k.id)} className="w-[110px] flex-none snap-start" />
      ))}
    </div>
  );
}

/** A small drawing of a fact, where drawing it says it: who's playing, how far it runs, how you each go. */
export type FactArt = Partial<Record<string, ReactNode>>;

/** The game's facts in one block, four across: each how it's set. A tap opens it under its own row; the game over it changes with it. */
export function Facts({ facts, art, open, onOpen, changed, children }: { facts: Fact[]; art: FactArt; open: string | null; onOpen: (id: string | null) => void; changed: Set<string>; children: ReactNode }) {
  const at = facts.findIndex((f) => f.label === open);
  const COLS = 4;
  const end = at < 0 ? -1 : Math.min(facts.length - 1, Math.floor(at / COLS) * COLS + COLS - 1);
  return (
    <div data-range-facts className="grid grid-cols-4 gap-px overflow-hidden rounded-[4px] bg-border">
      {facts.map((f, i) => (
        <Fragment key={f.label}>
          <button
            type="button"
            data-range-fact={f.id}
            aria-expanded={f.label === open}
            aria-label={`${f.label}: ${f.value}`}
            onClick={() => onOpen(f.label === open ? null : f.label)}
            className={`flex min-h-[70px] min-w-0 flex-col items-center px-1 pb-1.5 pt-1.5 text-center transition-colors duration-150 ${FOCUS} ${f.label === open ? "bg-[color-mix(in_oklab,var(--color-foreground)_16%,var(--color-secondary))]" : "bg-secondary"}`}
          >
            <span className="flex h-[22px] items-center justify-center" aria-hidden>
              {art[f.label] ?? art[f.id] ?? null}
            </span>
            <span className={`mt-0.5 flex min-h-[31px] items-center text-[13px] font-bold leading-[1.2] ${f.plain ? "text-muted-foreground" : ""} ${changed.has(f.id) ? "text-chyron-line" : ""}`}>{f.value}</span>
            <span className="text-[11px] leading-none text-muted-foreground">{f.label}</span>
          </button>
          {i === end && (
            <div data-range-open={facts[at].id} className="col-span-4 bg-secondary p-3 animate-in fade-in slide-in-from-top-1 duration-200 motion-reduce:animate-none">
              {children}
            </div>
          )}
        </Fragment>
      ))}
      {/* The last row filled, so the block stays one block. */}
      {Array.from({ length: (COLS - (facts.length % COLS)) % COLS }, (_, i) => (
        <span key={i} className="bg-secondary" />
      ))}
    </div>
  );
}

/** One of a few, or some of a few, as their names: the ones this game can have, what the chosen one does under them, and its own values. */
export function Choices({ list, onPick, line, children }: { list: { id: string; name: string; icon: string; on: boolean }[]; onPick: (id: string) => void; line?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {list.map((c) => (
          <button key={c.id} type="button" data-range-choice={c.id} aria-pressed={c.on} onClick={() => onPick(c.id)} className={`nd-press flex min-h-11 items-center gap-1.5 rounded-[4px] pl-2 pr-3 text-[14px] font-bold ${FOCUS} ${c.on ? PICKED : "bg-foreground/[0.07]"}`}>
            <Pictogram id={c.icon} className="size-6" />
            {c.name}
          </button>
        ))}
      </div>
      {line && <p className="mt-2.5 text-body-small leading-snug text-muted-foreground">{line}</p>}
      {children}
    </>
  );
}

/** What it could become: one tap each, on or off, with what it does. */
export function Turns({ turns, onTurn, wrap = false }: { turns: Turn[]; onTurn: (id: string) => void; wrap?: boolean }) {
  if (!turns.length) return null;
  return (
    <section data-range-turns aria-labelledby="range-turns">
      <h4 id="range-turns" className="mb-2 text-row font-bold">
        Make it…
      </h4>
      <div className={wrap ? "grid grid-cols-2 gap-1.5" : "-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]"}>
        {turns.map((t) => (
          <button
            key={t.id}
            type="button"
            data-range-turn={t.id}
            aria-pressed={t.on}
            onClick={() => onTurn(t.id)}
            className={`nd-press flex min-h-[62px] items-center gap-2.5 rounded-[4px] py-2 pl-2.5 pr-3 text-left ${wrap ? "min-w-0" : "w-[196px] flex-none"} ${FOCUS} ${t.on ? PICKED : "bg-secondary"}`}
          >
            <span className="relative flex-none" aria-hidden>
              <Pictogram id={t.icon} className="size-8" />
              {t.on && (
                <span className="absolute -right-1.5 -top-1.5 grid size-4 place-items-center rounded-full bg-foreground text-background">
                  <Check className="size-2.5" strokeWidth={5} />
                </span>
              )}
            </span>
            <span className="min-w-0">
              <b className="block text-[14px] font-extrabold leading-tight">{t.name}</b>
              <span className="mt-0.5 block text-[12px] leading-[1.25] text-muted-foreground">{t.line}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Say your own, always in reach: it opens where you say it. */
export function SayDock({ onSay, children = "Or say the game you want" }: { onSay: () => void; children?: ReactNode }) {
  return (
    <button type="button" data-range-say onClick={onSay} className={`flex h-12 w-full items-center gap-2.5 rounded-[4px] px-3.5 text-left text-body text-muted-foreground outline-[1.5px] -outline-offset-[1.5px] outline-edge/70 ${FOCUS}`}>
      <Sparkles className="size-5 flex-none" aria-hidden />
      {children}
    </button>
  );
}

/** A word of the sentence that's a setting: tap it. */
export function Word({ id, open, onOpen, changed, after = "", children }: { id: string; open: boolean; onOpen: () => void; changed: boolean; after?: string; children: string }) {
  const cut = children.lastIndexOf(" ") + 1;
  return (
    <button type="button" data-range-word={id} aria-expanded={open} onClick={onOpen} className={`rounded-[2px] font-extrabold underline decoration-2 underline-offset-[5px] ${FOCUS} ${open ? "bg-foreground/[0.18] decoration-foreground" : "decoration-foreground/45"} ${changed ? "text-chyron-line" : ""}`}>
      {children.slice(0, cut)}
      <span className="whitespace-nowrap">
        {children.slice(cut)}
        {after && <span className="inline-block font-medium no-underline">{after}</span>}
      </span>
    </button>
  );
}
