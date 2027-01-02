"use client";

import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { Bot, ChevronRight, Pencil, Plus, Search, Shuffle, X } from "lucide-react";
import type { Base } from "@/lib/game/start-gallery/index.js";
import { findKinds, type Wall, type WallKind } from "@/lib/game/start-gallery/wall.js";
import { Cover, COVER_H } from "../covers/cover";
import { FitLine } from "../ui/fit-line";
import { LIT } from "./lit";
import { useOnPage } from "./on-page";

// The wall (docs/design-round/game-board-shape.md): how long first, drawn; then what you'd say you want to do, with how many of each; then every kind there is as a picture, the first one
// wide. The same wall is Start a game's front (start/show-wall.tsx, sport-wall.tsx) and the watch along's picker: what it's given is all it knows. Which kinds, in what order and what's
// said of each is the catalogue's (lib/game/start-gallery/wall.js).

export { LIT };
const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";

export interface WallLength {
  id: string;
  name: string;
  /** What of the season it is: from here, to here, of so many. */
  from: number;
  to: number;
  total: number;
}
/** A long season's bars, as many as can be told apart. */
const BARS = 30;

/** How long it runs, drawn: the season's bars from here on, or just the one. */
export function Lengths({ of, at, onPick }: { of: WallLength[]; at: string; onPick: (id: string) => void }) {
  if (useOnPage())
    return (
      <div role="radiogroup" aria-label="How long" className="flex gap-1 rounded-[4px] bg-card p-1">
        {of.map((o) => (
          <button key={o.id} type="button" role="radio" data-length={o.id} aria-checked={o.id === at} onClick={() => onPick(o.id)} className={`nd-press relative h-10 min-w-0 flex-1 whitespace-nowrap rounded-[3px] text-row font-bold after:absolute after:-inset-1 after:content-[''] max-[359px]:text-body-small ${FOCUS} ${o.id === at ? LIT : "text-muted-foreground"}`}>
            {o.name}
          </button>
        ))}
      </div>
    );
  return (
    <div role="radiogroup" aria-label="How long" className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${of.length}, minmax(0, 1fr))` }}>
      {of.map((o) => {
        const by = Math.max(1, o.total / BARS);
        return (
          <button key={o.id} type="button" role="radio" data-length={o.id} aria-checked={o.id === at} onClick={() => onPick(o.id)} className={`nd-press flex h-[60px] min-w-0 flex-col justify-center gap-2 rounded-[4px] px-3 text-left max-[359px]:px-2 ${FOCUS} ${o.id === at ? LIT : "bg-card"}`}>
            <span aria-hidden className="flex h-3 items-end gap-[2px]">
              {Array.from({ length: Math.min(o.total, BARS) }, (_, i) => {
                // (A bar stands for a few where there are more of them than bars: lit if any of its own is in it.)
                const [a, b] = [Math.floor(i * by) + 1, Math.max(Math.floor(i * by) + 1, Math.floor((i + 1) * by))];
                return <i key={i} className={`max-w-[9px] flex-1 rounded-[1px] ${b >= o.from && a <= o.to ? "h-3 bg-foreground" : "h-1.5 bg-foreground/25"}`} />;
              })}
            </span>
            <b className="whitespace-nowrap text-row font-bold leading-none max-[359px]:text-detail">{o.name}</b>
          </button>
        );
      })}
    </div>
  );
}

const Chip = ({ id, on, n, onClick, children }: { id: string; on: boolean; n: number; onClick: () => void; children: ReactNode }) => (
  <button type="button" role="tab" data-group={id} aria-selected={on} onClick={onClick} className={`nd-press flex h-11 flex-none items-center gap-1.5 whitespace-nowrap rounded-[4px] px-3 text-row font-bold ${FOCUS} ${on ? LIT : "bg-card"}`}>
    {children}
    <span className="type-num text-row font-semibold text-muted-foreground">{n}</span>
  </button>
);

/** How much of you it takes; where there aren't enough of you, how it's played all the same. */
const Takes = ({ k }: { k: WallKind }) =>
  !k.need ? (
    <span data-often className="flex-none text-body-small font-bold leading-tight">{k.often}</span>
  ) : k.bots ? (
    <span data-often="bots" className="flex flex-none items-center gap-1 text-body-small font-bold leading-tight">
      <Bot className="size-4 flex-none" strokeWidth={2.5} aria-hidden />
      {k.bots === 1 ? "With a bot" : `With ${k.bots} bots`}
    </span>
  ) : (
    <span data-often="need" className="flex-none text-body-small font-bold leading-tight">Needs {k.need}</span>
  );

/** One kind: its cover, its name whole, what you do, and how much of you it takes. What's off the screen isn't drawn till it's near, and holds its place meanwhile. */
export function KindTile({ k, wide = false, onPick }: { k: WallKind & { cover?: string }; wide?: boolean; onPick: () => void }) {
  const size = wide ? "wide" : "tile";
  return (
    <button
      type="button"
      data-kind={k.id}
      aria-label={`${k.name}: ${k.line}. ${k.need ? `Needs ${k.need} of you${k.bots ? `, ${k.bots === 1 ? "a bot plays" : `${k.bots} bots play`}` : ""}` : k.often}`}
      onClick={onPick}
      className={`nd-press relative flex min-w-0 flex-col justify-start overflow-hidden rounded-[4px] bg-card text-left [content-visibility:auto] ${FOCUS} ${wide ? "col-span-2" : ""}`}
      style={{ containIntrinsicSize: `auto ${COVER_H[size] + 64}px` }}
    >
      <span className="relative block w-full flex-none" style={{ height: COVER_H[size] }}>
        <Cover kind={k.cover ?? k.id} size={size} n={k.n ?? undefined} bots={k.bots} />
      </span>
      <b className="type-caption block w-full px-3 pt-2.5 italic" style={{ lineHeight: 0.95 }}>
        <span className="block">
          <FitLine two sizes={wide ? [27, 25, 23] : [20, 19, 18, 17]} leading={0.95} className="name-gap">
            {k.name}
          </FitLine>
        </span>
      </b>
      <span className="flex w-full flex-wrap items-baseline justify-between gap-x-2 gap-y-1 px-3 pb-3 pt-1.5">
        <span data-line className="text-body-small font-semibold leading-tight text-muted-foreground">{k.line}</span>
        <Takes k={k} />
      </span>
    </button>
  );
}

/** One the show leads with: across the whole width, its name and who it's for beside its cover. (The first of them is a wide one, with who it's for under its name.) */
function LeadTile({ k, wide, onPick }: { k: WallKind; wide: boolean; onPick: () => void }) {
  const words = (
    <>
      <b className="type-caption block w-full italic" style={{ lineHeight: 0.95 }}>
        <FitLine two sizes={wide ? [27, 25, 23] : [25, 23, 21, 19]} leading={0.95} className="name-gap">
          {k.name}
        </FitLine>
      </b>
      <span data-lead-for className="mt-1.5 block text-row font-bold leading-tight text-pretty">{k.lead}</span>
      <span className="mt-1 flex w-full flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <span data-line className="text-body-small font-semibold leading-tight text-muted-foreground">{k.line}</span>
        {k.need && <Takes k={k} />}
      </span>
    </>
  );
  return (
    <button
      type="button"
      data-kind={k.id}
      data-lead={wide ? "first" : "next"}
      aria-label={`${k.name}. ${k.lead}: ${k.line}.${k.need ? ` Needs ${k.need} of you${k.bots ? `, ${k.bots === 1 ? "a bot plays" : `${k.bots} bots play`}` : ""}.` : ""}`}
      onClick={onPick}
      className={`nd-press relative col-span-2 flex min-w-0 overflow-hidden rounded-[4px] bg-card text-left ${FOCUS} ${wide ? "flex-col justify-start" : "items-stretch"}`}
    >
      <span className={`relative block flex-none ${wide ? "w-full" : "w-[calc(50%-3px)]"}`} style={wide ? { height: COVER_H.wide } : { minHeight: COVER_H.tile + 8 }}>
        <Cover kind={k.id} size={wide ? "wide" : "tile"} n={k.n ?? undefined} bots={k.bots} />
      </span>
      {wide ? <span className="block w-full px-3 pb-3 pt-2.5">{words}</span> : <span className="flex min-w-0 flex-1 flex-col justify-center px-3 py-2.5">{words}</span>}
    </button>
  );
}

/** What was typed, made into a game: under whatever it found, and on its own when it found nothing. */
const MakeIt = ({ words, alone, onMake }: { words: string; alone: boolean; onMake: () => void }) => (
  <button type="button" data-make-it onClick={onMake} className={`nd-press col-span-2 flex items-center gap-3.5 rounded-[4px] bg-card p-3.5 text-left ${FOCUS} ${alone ? "min-h-[104px]" : "min-h-[72px]"}`}>
    <span className="grid size-12 flex-none place-items-center rounded-[4px] bg-chyron text-chyron-foreground">
      <Pencil className="size-6" strokeWidth={2.5} aria-hidden />
    </span>
    <span className="min-w-0">
      <b className="type-caption block text-num italic leading-none">Make it</b>
      <span className="mt-1.5 line-clamp-2 block text-row font-semibold leading-tight text-muted-foreground">“{words}”</span>
    </span>
  </button>
);

/** Always in reach at the foot: find one, or say your own; and one picked for you. */
export function WallFoot({ q, onQ, onEnter, onSurprise }: { q: string; onQ: (q: string) => void; /** Return, with something typed. */ onEnter: () => void; onSurprise: () => void }) {
  const page = !!useOnPage();
  return (
    <div className="flex gap-1.5">
      <label className={`flex h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-[4px] bg-secondary pl-3.5 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-foreground ${q ? "" : "pr-3.5"}`}>
        <Search className="size-5 flex-none text-muted-foreground" strokeWidth={2.5} aria-hidden />
        <input
          data-find
          value={q}
          onChange={(e) => onQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || !q.trim()) return;
            e.preventDefault();
            e.currentTarget.blur();
            onEnter();
          }}
          enterKeyHint="search"
          maxLength={2000}
          placeholder="Find or make one"
          aria-label="Find a game, or say your own"
          className="h-full min-w-0 flex-1 bg-transparent text-body font-semibold outline-none placeholder:text-muted-foreground"
        />
        {q && (
          <button type="button" data-find-clear aria-label="Clear" onClick={() => onQ("")} className="grid size-11 flex-none place-items-center">
            <X className="size-5" aria-hidden />
          </button>
        )}
      </label>
      <button type="button" data-surprise aria-label={page ? "Shuffle" : "Surprise us"} onClick={onSurprise} className={`nd-press flex h-[52px] flex-none items-center justify-center gap-2 rounded-[4px] bg-secondary text-row font-bold ${page ? "px-4 max-[359px]:w-[52px] max-[359px]:px-0" : "w-[52px]"} ${FOCUS}`}>
        <Shuffle className="size-5" strokeWidth={2.5} aria-hidden />
        {page && <span className="max-[359px]:hidden">Shuffle</span>}
      </button>
    </div>
  );
}

/** Something else to start from here, a row over the covers. */
export const AlsoRow = ({ x }: { x: { id: string; title: string; sub: string; onPick: () => void } }) => (
  <button type="button" data-also={x.id} onClick={x.onPick} className={`nd-press flex min-h-14 w-full items-center gap-3 rounded-[4px] bg-card px-3 py-1.5 text-left ${FOCUS}`}>
    <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-foreground/[0.1]">
      <Plus className="size-5" strokeWidth={2.5} aria-hidden />
    </span>
    <span className="min-w-0 flex-1">
      <b className="block text-row font-bold leading-tight">{x.title}</b>
      <span className="mt-0.5 block text-detail font-semibold leading-tight text-muted-foreground">{x.sub}</span>
    </span>
    <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
  </button>
);

/** Kinds of the person's own under a name of theirs: games they saved, the ones made for this season. */
export interface WallShelf {
  id: string;
  name: string;
  kinds: (WallKind & { /** The kind it's drawn as. */ cover: string })[];
  onPick: (id: string) => void;
}

export interface KindWallProps {
  wall: Wall;
  /** Every other kind there is to find by typing, whatever length is up: `found` picks it with its own. */
  beyond?: WallKind[];
  bases: Base[];
  group: string;
  onGroup: (id: string) => void;
  /** What's typed at the foot; the watch along's has none. */
  q?: string;
  onPick: (k: WallKind) => void;
  /** Their own words, to our describer. */
  onMake?: ((words: string) => void) | null;
  shelves?: WallShelf[];
  /** Kinds this season can't have, and why, in a person's words. */
  not?: { why: string; names: string[] }[];
}

/** The groups, and the covers under them. Drawn the same wherever it stands. */
export function KindWall({ wall, beyond = [], bases, group, onGroup, q = "", onPick, onMake, shelves = [], not = [] }: KindWallProps) {
  const words = q.trim();
  const found = useMemo(() => (words ? findKinds(words, [...wall.kinds, ...beyond], bases) : []), [words, wall.kinds, beyond, bases]);
  const saved = useMemo(() => (words ? shelves.flatMap((s) => s.kinds.filter((k) => k.name.toLowerCase().includes(words.toLowerCase())).map((k) => ({ s, k }))) : []), [words, shelves]);
  const shelf = shelves.find((s) => s.id === group);
  const on = shelf || wall.groups.some((g) => g.id === group) ? group : "all";
  const list = on === "all" ? wall.kinds : wall.kinds.filter((k) => k.group === on);
  const [why, setWhy] = useState(false);
  const page = !!useOnPage();
  // The first is wide; down a page of its own so is every seventh after it, between three rows of two.
  // Where the show leads with some, they're first and larger, and what's after them counts from there.
  const leads = list.filter((k) => k.lead).length;
  const wide = (i: number) => (leads ? page && (i - leads) % 7 === 6 : page ? i % 7 === 0 : i === 0);
  // As it opens, what's in sight; everything under it once that's up, so the page comes in without a hitch.
  const [whole, setWhole] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWhole(true), 420);
    return () => clearTimeout(t);
  }, []);
  if (words) {
    const cant = not.flatMap((x) => x.names.filter((n) => n.toLowerCase().includes(words.toLowerCase())).map((n) => ({ n, why: x.why })));
    return (
      <div data-found={found.length} className="grid grid-cols-2 gap-1.5">
        {found.map((k) => (
          <KindTile key={k.id} k={k} onPick={() => onPick(k)} />
        ))}
        {saved.map(({ s, k }) => (
          <KindTile key={`${s.id}-${k.id}`} k={k} onPick={() => s.onPick(k.id)} />
        ))}
        {cant.map((x) => (
          <p key={x.n} data-cant className="col-span-2 rounded-[4px] bg-card px-3.5 py-3 text-body-small leading-snug text-muted-foreground">
            <b className="block text-row font-bold text-foreground">{x.n}</b>
            {x.why}
          </p>
        ))}
        {onMake && <MakeIt words={words} alone={!found.length && !saved.length} onMake={() => onMake(words)} />}
      </div>
    );
  }
  return (
    <>
      <div role="tablist" aria-label="Kinds of game" hidden={page} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
        <Chip id="all" on={on === "all"} n={wall.kinds.length} onClick={() => onGroup("all")}>
          All
        </Chip>
        {wall.groups.map((g) => (
          <Chip key={g.id} id={g.id} on={on === g.id} n={g.n} onClick={() => onGroup(g.id)}>
            {g.name}
          </Chip>
        ))}
        {shelves.map((s) => (
          <Chip key={s.id} id={s.id} on={on === s.id} n={s.kinds.length} onClick={() => onGroup(s.id)}>
            {s.name}
          </Chip>
        ))}
      </div>
      {!wall.kinds.length && !shelves.length && <p data-wall-none className="mt-2.5 rounded-[4px] bg-card px-3.5 py-4 text-row leading-snug">Nothing here plays on it yet. Say the game you want, below.</p>}
      {!shelf && (
        <div data-kinds={on} className={`grid grid-cols-2 gap-1.5 ${page ? "" : "mt-2.5"}`}>
          {(whole ? list : list.slice(0, 9)).map((k, i) => (k.lead ? <LeadTile key={k.id} k={k} wide={i === 0} onPick={() => onPick(k)} /> : <KindTile key={k.id} k={k} wide={wide(i)} onPick={() => onPick(k)} />))}
        </div>
      )}
      {(shelf ? [shelf] : on === "all" && whole ? shelves : []).map((s) => (
        <Fragment key={s.id}>
          {!shelf && <h2 className="type-section mb-2 mt-7">{s.name}</h2>}
          <div data-shelf={s.id} className={`grid grid-cols-2 gap-1.5 ${shelf ? "mt-2.5" : ""}`}>
            {s.kinds.map((k) => (
              <KindTile key={k.id} k={k} onPick={() => s.onPick(k.id)} />
            ))}
          </div>
        </Fragment>
      ))}
      {on === "all" && not.length > 0 && (
        <section data-not className="mt-7">
          <button type="button" aria-expanded={why} onClick={() => setWhy(!why)} className={`nd-press flex min-h-12 w-full items-center justify-between gap-3 rounded-[4px] bg-card px-3.5 text-left text-row font-bold text-muted-foreground ${FOCUS}`}>
            Not on this show
            <span className="type-num text-row font-semibold">{not.reduce((n, x) => n + x.names.length, 0)}</span>
          </button>
          {why && (
            <dl className="mt-1.5 flex flex-col gap-1.5">
              {not.map((x) => (
                <div key={x.why} className="rounded-[4px] bg-card px-3.5 py-3">
                  <dt className="text-body-small font-bold leading-snug">{x.why}</dt>
                  <dd className="mt-0.5 text-body-small leading-snug text-muted-foreground">{x.names.join(", ")}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      )}
    </>
  );
}
