"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { Check, ChevronDown, Undo2 } from "lucide-react";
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

const CHIP = "nd-press flex h-11 flex-none items-center gap-1.5 whitespace-nowrap rounded-[4px] px-3 text-row font-bold";
/** All of them, then the groups, each with its number: a tap on a group shows its kinds in the row, on All every kind there is. */
export function GroupChips({ groups, value, onPick, onAll }: { groups: KindGroup[]; value: string | null; onPick: (id: string) => void; onAll: () => void }) {
  return (
    <div data-range-groups className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
      <button type="button" data-range-all onClick={onAll} aria-label={`All ${groups.reduce((n, g) => n + g.kinds.length, 0)} kinds of game`} className={`${CHIP} bg-secondary ${FOCUS}`}>
        All
        <span className="type-num text-row font-semibold text-muted-foreground">{groups.reduce((n, g) => n + g.kinds.length, 0)}</span>
      </button>
      <div role="tablist" aria-label="Kinds of game" className="flex gap-1.5">
        {groups.map((g) => (
          <button key={g.id} type="button" role="tab" aria-selected={g.id === value} data-range-group={g.id} onClick={() => onPick(g.id)} className={`${CHIP} ${FOCUS} ${g.id === value ? PICKED : "bg-secondary"}`}>
            {g.name}
            <span className="type-num text-row font-semibold text-muted-foreground">{g.kinds.length}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Every kind there is, by group, on a page of its own: a tap puts it up on the dial. `lead`: what's true of all of them now (nobody's been
 *  announced); `after`: what else there is to start from; `not`: the kinds `show` can't have, and why, last. */
export function AllKinds({ groups, chosen, onPick, lead, after, not = [], show }: { groups: KindGroup[]; chosen: string | null; onPick: (id: string) => void; lead?: string | null; after?: ReactNode; not?: { why: string; names: string[] }[]; show?: string }) {
  return (
    <div data-range-page className="flex flex-col gap-6">
      {lead && (
        <p data-range-later className="-mb-1 text-body-small leading-snug text-muted-foreground">
          {lead}
        </p>
      )}
      {groups.map((g) => (
        <section key={g.id} data-range-section={g.id} aria-labelledby={`range-${g.id}`}>
          <h3 id={`range-${g.id}`} className="mb-2 flex items-baseline gap-2 text-body font-bold">
            {g.name}
            <span className="type-num text-body font-semibold text-muted-foreground">{g.kinds.length}</span>
          </h3>
          <div className="grid grid-cols-3 gap-1.5">
            {g.kinds.map((k) => (
              <KindTile key={k.id} k={k} on={k.id === chosen} onPick={() => onPick(k.id)} />
            ))}
          </div>
        </section>
      ))}
      {after}
      {not.length > 0 && (
        <section data-range-not aria-labelledby="range-not">
          <h3 id="range-not" className="mb-1 text-body font-bold">
            Not on {show}
          </h3>
          <dl className="divide-y divide-border">
            {not.map((x) => (
              <div key={x.why} className="py-2">
                <dt className="text-body-small font-semibold leading-snug">{x.names.join(", ")}</dt>
                <dd className="mt-0.5 text-body-small leading-snug text-muted-foreground">{x.why}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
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
      className={`nd-press flex min-w-0 flex-col items-stretch rounded-[4px] px-1 pb-1.5 pt-1.5 text-center ${FOCUS} ${on ? PICKED : "bg-secondary"} ${className}`}
    >
      {k.pic ? <span className="flex h-[48px] items-center justify-center">{k.pic}</span> : <KindPic id={k.id} icon={k.icon} />}
      <b className="mt-1 block text-balance text-body-small font-extrabold leading-[1.15]">{k.name}</b>
      <span className="mt-[2px] block text-balance text-detail leading-[1.2] text-muted-foreground [@media(max-height:700px)]:group-data-[row]:hidden">{k.line}</span>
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
    <div ref={ref} data-range-row data-row className="group relative -mx-4 flex snap-x snap-proximity scroll-px-4 gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
      {kinds.map((k) => (
        <KindTile key={k.id} k={k} on={k.id === chosen} onPick={() => onPick(k.id)} className="w-[108px] flex-none snap-start" />
      ))}
    </div>
  );
}

/** A small drawing of a fact, where drawing it says it: who's playing, how far it runs, how you each go. */
export type FactArt = Partial<Record<string, ReactNode>>;

/** The game's facts in one block, on two rows that fill it: each how it's set. A tap opens it under its own row; the game over it changes
 *  with it. */
export function Facts({ facts, art, open, onOpen, children }: { facts: Fact[]; art: FactArt; open: string | null; onOpen: (id: string | null) => void; children: ReactNode }) {
  const top = facts.length > 4 ? Math.ceil(facts.length / 2) : facts.length;
  const rows = [facts.slice(0, top), facts.slice(top)].filter((r) => r.length);
  // What opens is seen whole, under the field at the foot of the sheet: the page moves up for it, as far as the block's own top.
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = open ? box.current?.querySelector("[data-range-open]") : null;
    const root = box.current?.closest(".overflow-y-auto");
    if (!panel || !root) return;
    const [p, r, b] = [panel, root, box.current!].map((e) => e.getBoundingClientRect());
    const by = Math.min(p.bottom - r.bottom + 28, b.top - r.top - 8);
    if (by > 0) root.scrollBy({ top: by, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [open]);
  return (
    <section aria-label="How it’s set">
    <p className="mb-1 text-detail leading-tight text-muted-foreground">
      Ready as it is. Tap <ChevronDown className="inline size-3.5 -translate-y-px" aria-label="an arrow" /> to change it.
    </p>
    <div ref={box} data-range-facts className="flex flex-col gap-px overflow-hidden rounded-[4px] bg-border">
      {rows.map((row, k) => {
        const at = row.find((f) => f.label === open);
        return (
          <Fragment key={k}>
            <div className="grid gap-px" style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}>
              {row.map((f) => (
                <button
                  key={f.label}
                  type="button"
                  data-range-fact={f.id}
                  aria-expanded={f.label === open}
                  aria-label={`${f.label}: ${f.value}`}
                  onClick={() => onOpen(f.label === open ? null : f.label)}
                  className={`flex min-h-[62px] min-w-0 flex-col items-center px-1 pb-1.5 pt-1 text-center transition-colors duration-150 ${FOCUS} ${f.label === open ? "bg-[color-mix(in_oklab,var(--color-foreground)_16%,var(--color-secondary))]" : "bg-secondary"}`}
                >
                  <span className="flex h-[20px] items-center justify-center" aria-hidden>
                    {art[f.label] ?? art[f.id] ?? null}
                  </span>
                  <span className={`mt-0.5 flex min-h-[31px] items-center text-detail font-bold leading-[1.2] ${f.plain ? "text-muted-foreground" : ""}`}>{f.value}</span>
                  <span className="flex items-center gap-px text-badge leading-none text-muted-foreground">
                    {f.label}
                    {!f.fixed && <ChevronDown className={`-mr-1 size-3 flex-none transition-transform ${f.label === open ? "rotate-180" : ""}`} strokeWidth={3} aria-hidden />}
                  </span>
                </button>
              ))}
            </div>
            {at && (
              <div data-range-open={at.id} className="bg-secondary p-3 animate-in fade-in slide-in-from-top-1 duration-200 motion-reduce:animate-none">
                {children}
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
    </section>
  );
}

/** One of a few, or some of a few, as their names: the ones this game can have, what the chosen one does under them, and its own values. */
export function Choices({ list, onPick, line, children }: { list: { id: string; name: string; icon: string; on: boolean }[]; onPick: (id: string) => void; line?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {list.map((c) => (
          <button key={c.id} type="button" data-range-choice={c.id} aria-pressed={c.on} onClick={() => onPick(c.id)} className={`nd-press flex min-h-11 items-center gap-1.5 rounded-[4px] pl-2 pr-3 text-body-small font-bold ${FOCUS} ${c.on ? PICKED : "bg-foreground/[0.07]"}`}>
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

/** What it could become: one tap each, on or off, with what it does. Undo takes back the last thing changed, here or in the block. */
export function Turns({ turns, onTurn, onUndo, undoes }: { turns: Turn[]; onTurn: (id: string) => void; onUndo?: (() => void) | null; undoes?: string | null }) {
  if (!turns.length && !onUndo) return null;
  return (
    <section data-range-turns aria-labelledby="range-turns">
      <div className="mb-1 flex min-h-9 items-center justify-between gap-3">
        <h4 id="range-turns" className="text-row font-bold">
          {turns.length ? "Make it different" : ""}
        </h4>
        {onUndo && (
          <button type="button" data-range-undo onClick={onUndo} className={`-my-1 flex min-h-11 items-center gap-1.5 rounded-[4px] px-1 text-body-small font-bold ${FOCUS}`}>
            <Undo2 className="size-4" aria-hidden />
            Undo{undoes ? ` ${undoes}` : ""}
          </button>
        )}
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
        {turns.map((t) => (
          <button key={t.id} type="button" data-range-turn={t.id} aria-pressed={t.on} onClick={() => onTurn(t.id)} className={`nd-press flex min-h-[62px] w-[196px] flex-none items-center gap-2.5 rounded-[4px] py-2 pl-2.5 pr-3 text-left ${FOCUS} ${t.on ? PICKED : "bg-secondary"}`}>
            <span className="grid size-8 flex-none place-items-center" aria-hidden>
              {t.on ? (
                <span className="grid size-6 place-items-center rounded-full bg-foreground text-background">
                  <Check className="size-3.5" strokeWidth={4} />
                </span>
              ) : (
                <Pictogram id={t.icon} className="size-8" />
              )}
            </span>
            <span className="min-w-0">
              <b className="block text-body-small font-extrabold leading-tight">{t.name}</b>
              <span className="mt-0.5 block text-detail leading-[1.2] text-muted-foreground">{t.line}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
