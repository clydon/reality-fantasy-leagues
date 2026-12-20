"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, CircleHelp, Check, Gamepad2 } from "lucide-react";
import type { CallLineStatus } from "./live-chat";

// The live views' folding (docs/PLAN-watch-along-split.md W2), one part for a show's watch along and a sport's live view: every card
// and call in the top folds to one line (its mark, one fact, your place, a chevron) unless it's waiting on you or just changed.
// The rules: a call waiting on you opens full, outlined; a card that just changed says so on its line (a light sweeps it, the
// points count up, "+5" floats off, its chip pops), then opens itself for 8 s with the change marked and a line draining, and
// folds; one card opens itself at a time, and nothing opens itself over a call waiting on you (the change says itself on its line).
// Whatever you open or fold yourself stays so for the night. Four games or more are one line of their own (FoldGroup), opened by a tap. Folding moves only the top: the chat's pane never changes size.
// Reduced motion: it all simply switches.

/** How long a card that just changed stays open by itself, and how long its line says the change. */
export const AUTO_MS = 8000;
const SAID_MS = 30_000;
/** The line plays the change first (sweep, count, chip), then the card opens. */
const LINE_MS = 1150;
const KEY = "gys-folds";
const still = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** What changed on a card: `key` is new each time it changes; `line` replaces the card's fact for a while ("Linnea +5 · Reward"),
 *  `chip` its place ("Now 1st", white: Score it is the screen's one yellow), `plus` floats off ("+5"), and the points count from
 *  `from` to `to`. `arrived`: a card new since the last read opens itself too (a call you just made: decision 36). */
export type FoldChange = { key: string; line?: string | null; chip?: string | null; plus?: string | null; from?: number | null; to?: number | null; arrived?: boolean };
/** `waiting`: a call waiting on you (open, outlined; nothing opens itself over it). `first`: open until you fold it (the cast card
 *  for a watcher with no games). */
export type FoldItem = { id: string; waiting?: boolean; first?: boolean; change?: FoldChange | null };

// What you opened or folded yourself, for the night (the last few nights kept, so another night starts fresh).
type Kept = { night: string; open: Record<string, boolean> }[];
function readKept(night: string): Record<string, boolean> {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "[]") as Kept).find((k) => k.night === night)?.open ?? {};
  } catch {
    return {};
  }
}
function writeKept(night: string, open: Record<string, boolean>) {
  try {
    const all = (JSON.parse(localStorage.getItem(KEY) ?? "[]") as Kept).filter((k) => k.night !== night);
    localStorage.setItem(KEY, JSON.stringify([{ night, open }, ...all].slice(0, 4)));
  } catch {
    // A private window: your say lasts the visit.
  }
}

export interface Folds {
  isOpen: (id: string) => boolean;
  toggle: (id: string) => void;
  /** A group's line (FoldGroup): folding it folds whatever you'd opened inside it too, each back to folding by the rules. */
  toggleGroup: (id: string, inside: string[]) => void;
  /** Opened by your say (a call's line in the chat, a touch inside a card that opened itself): kept open, as a tap on its line would. */
  open: (id: string) => void;
  /** The change its line says now, with `n` new each time (it replays the line's motion). */
  said: (id: string) => (FoldChange & { n: number }) | null;
  /** This card opened itself and is draining (the opened card marks the change: "Just now"). */
  auto: (id: string) => boolean;
  waiting: (id: string) => boolean;
}

/**
 * The top's folding, for one night (`night`: the episode or the game). `items` in the order they stack; each change to an item's
 * `change.key` after the first read is a change. A waiting item you haven't folded is open; the rest are folded unless they just
 * changed or you opened them.
 */
export function useFolds(night: string, items: FoldItem[]): Folds {
  const [mine, setMine] = useState<{ night: string; open: Record<string, boolean> }>(() => ({ night, open: readKept(night) }));
  const kept = mine.night === night ? mine.open : readKept(night);
  if (mine.night !== night) setMine({ night, open: kept });
  const [auto, setAuto] = useState<{ id: string; phase: "line" | "open" } | null>(null);
  const [said, setSaid] = useState<Record<string, FoldChange & { n: number; until: number }>>({});
  const seen = useRef<Map<string, string | null> | null>(null);
  const n = useRef(0);
  const waitingIds = new Set(items.filter((i) => i.waiting).map((i) => i.id));
  const firstIds = new Set(items.filter((i) => i.first).map((i) => i.id));
  const callOpen = items.some((i) => i.waiting && kept[i.id] !== false);
  const sig = items.map((i) => `${i.id}=${i.change?.key ?? ""}`).join("|");
  useEffect(() => {
    const before = seen.current;
    seen.current = new Map(items.map((i) => [i.id, i.change?.key ?? null]));
    // The first read, and a card that's only just arrived, aren't changes (unless it says it `arrived`: a call you just made).
    if (!before) return;
    const fresh = items.filter((i) => i.change && (before.has(i.id) ? before.get(i.id) !== i.change.key : !!i.change.arrived));
    if (!fresh.length) return;
    const now = Date.now();
    setSaid((s) => {
      const x = { ...s };
      for (const i of fresh) x[i.id] = { ...i.change!, n: ++n.current, until: now + SAID_MS };
      return x;
    });
    // One opens itself, never over a call waiting on you, never one you've opened or folded yourself.
    const pick = fresh.find((i) => kept[i.id] === undefined && !i.waiting);
    if (pick && !callOpen) setAuto((a) => a ?? { id: pick.id, phase: still() ? "open" : "line" });
    // Only a change in the items' changes: the rest is read as it stands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  // The line plays, the card opens, it drains, it folds.
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => setAuto(auto.phase === "line" ? { ...auto, phase: "open" } : null), auto.phase === "line" ? LINE_MS : AUTO_MS);
    return () => clearTimeout(t);
  }, [auto]);
  // A call comes to wait on you: what opened itself folds, so the call's in view.
  if (auto && callOpen) setAuto(null);
  // A line says its change for a while, then its fact again.
  const nextEnd = Math.min(Infinity, ...Object.values(said).map((s) => s.until));
  useEffect(() => {
    if (!Number.isFinite(nextEnd)) return;
    const t = setTimeout(() => setSaid((s) => Object.fromEntries(Object.entries(s).filter(([, v]) => v.until > Date.now()))), Math.max(0, nextEnd - Date.now()) + 50);
    return () => clearTimeout(t);
  }, [nextEnd]);
  const isOpen = (id: string) => kept[id] ?? (waitingIds.has(id) || firstIds.has(id) || (auto?.id === id && auto.phase === "open"));
  const say = (id: string, to: boolean, forget: string[] = []) => {
    const open = { ...kept, [id]: to };
    for (const x of forget) delete open[x];
    setMine({ night, open });
    writeKept(night, open);
    if (auto && (auto.id === id || forget.includes(auto.id))) setAuto(null);
  };
  return {
    isOpen,
    toggle: (id) => say(id, !isOpen(id)),
    toggleGroup: (id, inside) => say(id, !isOpen(id), isOpen(id) ? inside : []),
    open: (id) => kept[id] !== true && say(id, true),
    said: (id) => said[id] ?? null,
    auto: (id) => auto?.id === id && auto.phase === "open" && kept[id] === undefined,
    waiting: (id) => waitingIds.has(id),
  };
}

/** A number counting from one value to another as a change lands (eased, 700 ms); still, it's simply the new one. */
function CountUp({ from, to, n, fmt }: { from: number; to: number; n: number; fmt: (x: number) => string }) {
  const [x, setX] = useState(from);
  const plain = still() || from === to;
  useEffect(() => {
    if (plain) return;
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      setX(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [from, to, n, plain]);
  return <>{fmt(plain ? to : x)}</>;
}

/** A card's mark: two letters on its colour, or an icon. */
export function FoldMark({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span aria-hidden className="grid size-[30px] flex-none place-items-center rounded-[3px] text-detail font-extrabold text-[#121018] [&_svg]:size-[17px] [&_svg]:stroke-[2.4]" style={{ background: color }}>
      {children}
    </span>
  );
}

/** A game's mark from its name ("Lineup League" LL) on a colour of its own, the same every night. Content hues only (Home's round,
 *  BACKLOG 572 (4)): no gold (a second yellow, the move's) and no red-pink (Live's); each holds 4.5:1 with the mark's ink. */
const MARKS = ["#5b8def", "#a76bb0", "#35b5a5", "#e88a3c", "#7fb069", "#8fe6d8"];
const hashOf = (id: string) => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
};
/** The show's games, each on a colour no other of them has (up to six): set when a show's games are read (show-space.ts), so two
 *  games side by side never share a square (lane 1 part 5, BACKLOG 576 (o): Lineup League and Pool Party were both teal). */
let ALLOC = new Map<string, string>();
let ALLOC_KEY = "";
export function markGames(ids: readonly string[]) {
  const sorted = [...new Set(ids)].sort();
  const key = sorted.join(",");
  if (key === ALLOC_KEY) return;
  const out = new Map<string, string>();
  const used = new Set<number>();
  for (const id of sorted) {
    let k = hashOf(id) % MARKS.length;
    for (let i = 0; i < MARKS.length && used.has(k); i++) k = (k + 1) % MARKS.length;
    used.add(k);
    if (used.size >= MARKS.length) used.clear();
    out.set(id, MARKS[k]);
  }
  ALLOC = out;
  ALLOC_KEY = key;
}
export function gameMark(id: string, name: string) {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, "").split(/\s+/).filter(Boolean);
  const letters = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)).toUpperCase();
  return { letters, color: ALLOC.get(id) ?? MARKS[hashOf(id) % MARKS.length] };
}

/** "Just now" on an opened card that changed (white: the screen's yellow is Score it's). */
export function JustNow() {
  return <span data-fold-just className="type-caption flex-none rounded-[3px] bg-foreground px-1.5 py-0.5 text-[12px] leading-none text-background motion-safe:animate-[fold-pop_.46s_cubic-bezier(.3,1.6,.5,1)_both]">Just now</span>;
}

/** The chevron that folds an opened card, in its header. */
export function FoldButton({ onFold, label }: { onFold: () => void; label: string }) {
  return (
    <button type="button" data-fold-close onClick={onFold} aria-label={`Fold ${label}`} aria-expanded className="relative -my-1.5 -mr-2 grid size-9 flex-none place-items-center rounded-full text-muted-foreground before:absolute before:-inset-1 before:content-[''] active:bg-secondary">
      <ChevronDown className="size-[18px] rotate-180 transition-transform duration-[340ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-safe:animate-[fold-turn_.34s_cubic-bezier(.2,.8,.2,1)_both]" aria-hidden />
    </button>
  );
}

export type FoldLineProps = {
  mark: React.ReactNode;
  name: string;
  fact: string;
  /** Your place big with its measure under it ("1st" / "21.0"; `fmt` counts the measure up when a change brings it), or `right`. */
  place?: { big: string; small?: string | null; fmt?: (x: number) => string } | null;
  right?: React.ReactNode;
};

/**
 * One card or call, folded or open. Folded, its line; open, `children` in its place (the card as it is, its header holding a
 * FoldButton). The two swap with the card springing open (the rows' heights, 340 ms), the opened card's chevron turning. A change
 * plays on the line first. `outline`: a call waiting on you, outlined in the chyron's line. `folded`: a folded face of its own in
 * place of the line (the show's cast rail), its opener marked `data-fold-opener`.
 */
export function FoldCard({ id, folds, line, folded, outline = false, children, attrs }: { id: string; folds: Folds; line?: FoldLineProps; folded?: (onOpen: () => void) => React.ReactNode; outline?: boolean; children: (f: { fold: () => void; just: boolean }) => React.ReactNode; attrs?: Record<string, string | undefined> }) {
  const open = folds.isOpen(id);
  const said = folds.said(id);
  const just = folds.auto(id);
  // The opened card stays drawn while it folds (and after: a later open springs from it at once).
  const [drawn, setDrawn] = useState(open);
  if (open && !drawn) setDrawn(true);
  // Your own open or fold carries the keyboard's focus across (the side you left goes inert): to the card's chevron, or the line.
  const toggle = () => {
    folds.toggle(id);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-fold="${CSS.escape(id)}"] ${open ? "[data-fold-line], [data-fold-opener]" : "[data-fold-close]"}`)?.focus({ preventScroll: true }));
  };
  return (
    <div
      {...attrs}
      data-fold={id}
      data-fold-open={open ? "1" : "0"}
      className={`relative grid rounded-[12px] transition-[grid-template-rows] duration-[340ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${outline && open ? "after:pointer-events-none after:absolute after:inset-0 after:rounded-[12px] after:shadow-[inset_0_0_0_1.5px_var(--color-chyron-line)] after:content-['']" : ""} ${just ? "motion-safe:animate-[fold-glow_1.4s_ease-out]" : ""}`}
      style={{ gridTemplateRows: open ? "0fr 1fr" : "1fr 0fr" }}
    >
      {/* The two cross as the rows spring: the line fades as the card fades in, so it reads as one card growing. */}
      <div className={`min-h-0 overflow-hidden transition-opacity duration-200 ease-out motion-reduce:transition-none ${open ? "opacity-0" : "opacity-100"}`} inert={open} aria-hidden={open || undefined}>
        {folded ? folded(toggle) : line ? <FoldLine {...line} said={said} onOpen={toggle} /> : null}
      </div>
      <div className={`min-h-0 overflow-hidden rounded-[12px] bg-card transition-opacity duration-200 ease-out motion-reduce:transition-none ${open ? "opacity-100" : "opacity-0"}`} inert={!open} aria-hidden={!open || undefined}>
        {drawn && (
          // A touch inside a card that opened itself makes it yours: it stays open (it never folds under your finger).
          <div className="relative" onPointerDownCapture={just ? () => folds.open(id) : undefined}>
            {children({ fold: toggle, just })}
            {just && <i aria-hidden data-fold-drain className="absolute inset-x-3 bottom-1.5 h-0.5 origin-left rounded-full bg-chyron motion-safe:animate-[fold-drain_8s_linear_forwards] motion-reduce:hidden" />}
          </div>
        )}
      </div>
    </div>
  );
}

/** Your games fold into one line from here up: fewer are a line each, as short as the line that would hold them. */
const GROUP_FROM = 4;
const GROUP = "games";

/**
 * Your games in a live view, as one line once there are several ("10 games" over their names; the user, 2026-12-15: "a games expander
 * so we don't have a ton of game cluttering the view"). A tap opens the list under it and it stays so for the night. Folded, it
 * speaks for them: a game that moves says so on this line (the sweep, "Outlast · Linnea +5", its new place), then that game's card
 * opens itself beneath for its 8 s and goes; several at once say how many.
 */
export function FoldGroup({ folds, items }: { folds: Folds; items: { id: string; name: string; el: React.ReactNode }[] }) {
  if (items.length < GROUP_FROM) return <>{items.map((i) => i.el)}</>;
  const open = folds.isOpen(GROUP);
  const moved = open ? [] : items.flatMap((i) => { const s = folds.said(i.id); return s ? [{ name: i.name, s }] : []; });
  const last = moved.length ? moved.reduce((a, b) => (b.s.n > a.s.n ? b : a)) : null;
  const what = last && (last.s.line ?? last.s.plus);
  const said = !last ? null : moved.length > 1 ? { key: "", n: last.s.n, line: `${moved.length} games moved` } : { key: "", n: last.s.n, line: what ? `${last.name} · ${what}` : last.name, chip: last.s.chip, plus: last.s.plus };
  return (
    <div data-fold-games={open ? "1" : "0"} className="flex flex-col [&_[data-fold]]:!animate-none">
      <FoldLine
        mark={
          <FoldMark color="var(--color-secondary)">
            <Gamepad2 className="text-foreground" />
          </FoldMark>
        }
        name={`${items.length} games`}
        fact={open ? "" : items.map((i) => i.name).join(" · ")}
        said={said}
        open={open}
        onOpen={() => folds.toggleGroup(GROUP, items.map((i) => i.id))}
      />
      {items.map((i) => {
        const shown = open || folds.isOpen(i.id);
        return (
          <div key={i.id} data-fold-in={shown ? "1" : "0"} inert={!shown} aria-hidden={!shown || undefined} className={`grid transition-[grid-template-rows,opacity] duration-[340ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${shown ? "opacity-100" : "opacity-0"}`} style={{ gridTemplateRows: shown ? "1fr" : "0fr" }}>
            <div className="min-h-0 overflow-hidden">
              <div className="pt-1.5">{i.el}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function FoldLine({ mark, name, fact, place, right, said, open = false, onOpen }: FoldLineProps & { said: (FoldChange & { n: number }) | null; open?: boolean; onOpen: () => void }) {
  const text = said?.line || fact;
  const moving = said && !still();
  return (
    <button
      type="button"
      data-fold-line
      aria-expanded={open}
      onClick={onOpen}
      className="nd-press relative flex min-h-[52px] w-full items-center gap-2.5 overflow-hidden rounded-[12px] bg-card py-1.5 pl-2.5 pr-1.5 text-left"
    >
      {/* The change's light sweeps the line once. */}
      {moving && <i key={`s${said.n}`} aria-hidden className="pointer-events-none absolute inset-0 animate-[fold-sweep_.9s_cubic-bezier(.3,.1,.2,1)_forwards] bg-[linear-gradient(100deg,transparent_0_35%,rgba(255,197,49,.38)_50%,transparent_65%_100%)]" />}
      {mark}
      <span className="min-w-0 flex-1">
        <b className="block truncate text-row font-bold leading-tight">{name}</b>
        {text && <small data-fold-fact className="block truncate text-[12.5px] text-muted-foreground">{text}</small>}
      </span>
      <span className="flex flex-none items-center gap-1 text-right">
        {said?.chip ? (
          <span key={`c${said.n}`} data-fold-chip className="inline-flex h-[22px] items-center rounded-[5px] bg-foreground px-[7px] text-[12px] font-extrabold text-background motion-safe:animate-[fold-pop_.46s_cubic-bezier(.3,1.6,.5,1)_both]">
            {said.chip}
          </span>
        ) : place ? (
          <span data-fold-place className="flex flex-col items-end">
            <b className="type-num text-[22px] leading-none">{place.big}</b>
            {place.small && (
              <small className="type-num text-badge text-muted-foreground">
                {said && place.fmt && said.from != null && said.to != null ? <CountUp from={said.from} to={said.to} n={said.n} fmt={place.fmt} /> : place.small}
              </small>
            )}
          </span>
        ) : (
          right
        )}
      </span>
      {moving && said.plus && (
        <b key={`p${said.n}`} aria-hidden className="type-num pointer-events-none absolute right-14 top-1.5 animate-[fold-rise_1.1s_cubic-bezier(.2,.8,.2,1)_forwards] text-[18px] text-chyron opacity-0">
          {said.plus}
        </b>
      )}
      <ChevronDown className={`size-[18px] flex-none text-muted-foreground transition-transform duration-[340ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );
}

/** A call's line, both views: a question mark, the question, whose call and what you said ("you said Savu"; else `more`, when it
 *  was made), and on the right how it went ("✓ +1"), "Answer" while it waits on you, or, answered and waiting on what happens,
 *  its `state` ("Open", "Locked"): the answer's already in the line. */
export function callLine({ by, ask, status, said, more, state }: { by: { name: string; mine: boolean }; ask: string; status: CallLineStatus; said?: string | null; more?: string | null; state: string }): FoldLineProps {
  const shown: CallLineStatus = status.mark === "mine" && said ? { text: state, mark: null } : status;
  return {
    mark: (
      <FoldMark color="var(--color-secondary)">
        <CircleHelp className="text-chyron-line" />
      </FoldMark>
    ),
    name: ask,
    fact: [by.mine ? "Your call" : `${by.name}'s call`, said ? `you said ${said}` : more].filter(Boolean).join(" · "),
    right: (
      <span data-fold-status={shown.mark ?? ""} className={`flex max-w-[110px] items-center gap-1 text-body-small font-bold ${shown.mark === "won" ? "text-good" : shown.mark === "ask" ? "text-chyron-line" : shown.mark === "mine" ? "rounded-[4px] bg-foreground px-1.5 py-0.5 text-background" : "text-muted-foreground"}`}>
        {shown.mark === "won" && <Check className="size-3.5 flex-none stroke-[3]" aria-label="You called it" />}
        <span className="truncate">{shown.text}</span>
      </span>
    ),
  };
}
