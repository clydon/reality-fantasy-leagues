"use client";

// A season, a number an episode: the ones you've seen are lit up to the last, the ones to come only said, and everybody's on the last one they've seen. A
// tap, or the arrows. One grid wherever somebody says how far they are: adding a show (welcome/how-far.tsx: the numbers are what's looked for, so faces stand
// on their corners), and where everyone is (where-you-are.tsx, `tall`: the faces are, so they're in it, yours ringed, and it goes with you as you move).
import { epName } from "@/lib/game/show-words";
import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ACROSS, rowsIn, standing } from "@/lib/game/adding";
import { m } from "@/new/ui/motion";
import { namesLine } from "../couch/where";
import { Avatar } from "../ui/bars";

/** Somebody else on it, and the last one they've seen: only who you may already see (never somebody who watches it privately). */
export interface Standing {
  id: string;
  name: string;
  seen: number;
}

/** Room over the first row, for the faces standing on it. */
const TOP = 6;
const GAP = 4;
/** A long season in its own place: some rows and half of one, which says there's more; fewer on a phone that hasn't the room, so what's under it stays in
 *  sight. `most`: the tallest of them. */
const SIZES = {
  low: { h: 48, most: 238, box: "h-[238px] [@media(max-height:800px)]:h-[186px] [@media(max-height:680px)]:h-[134px]" },
  tall: { h: 58, most: 285, box: "h-[285px] [@media(max-height:680px)]:h-[223px]" },
};
/** How many rows of the tall one stand still: thirty episodes. */
export const TALL_ROWS = 5;

const RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

export function SeasonGrid({
  last,
  scrolls,
  aired,
  seen,
  word,
  names,
  people,
  go,
  tall = false,
  you = null,
  from = 1,
  to = aired,
  onSay,
}: {
  last: number;
  scrolls: boolean;
  aired: number;
  /** The one that's lit: where you are, or would be. */
  seen: number;
  word: string;
  /** What one's called aloud ("Game 4: Rays at Brewers"). */
  names?: Record<number, string>;
  people: Standing[];
  /** Another each time a long one should be brought to where you are (0: never). */
  go: number;
  /** Faces in the squares, not on their corners. */
  tall?: boolean;
  /** Your own face, on the one that's lit. */
  you?: { id: string; name: string } | null;
  /** The first and the last a tap may land on: a season you play only goes on, as far as its results are in. None: `from` past `to`. */
  from?: number;
  to?: number;
  onSay: (n: number) => void;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const at = useMemo(() => standing(people, aired), [people, aired]);
  const size = SIZES[tall ? "tall" : "low"];
  const step = size.h + GAP;
  // The arrows' place in it: one stop for the Tab key, however many there are.
  const [stop, setStop] = useState<number | null>(null);
  const here = Math.max(from, Math.min(to, stop ?? Math.max(1, seen)));
  const focus = useRef(false);
  /** Scrolled in its own place, so `n` is in sight with a row either side. */
  const show = (n: number) => {
    const el = box.current;
    if (!el || !scrolls) return;
    const y = Math.floor((n - 1) / ACROSS) * step;
    if (y < el.scrollTop + step / 2 || y + step > el.scrollTop + el.clientHeight - step / 2) el.scrollTop = Math.max(0, y - el.clientHeight / 2 + step / 2);
    setTop(el.scrollTop);
  };
  useLayoutEffect(() => {
    if (go) show(Math.max(1, seen));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as an answer's given, never as a number is tapped: nothing moves under a finger
  }, [go]);
  useLayoutEffect(() => {
    if (!focus.current) return;
    focus.current = false;
    box.current?.querySelector<HTMLElement>(`[data-episode="${here}"]`)?.focus({ preventScroll: scrolls });
  }, [here, top, scrolls]);
  const onKey = (e: KeyboardEvent) => {
    const next = { ArrowRight: here + 1, ArrowLeft: here - 1, ArrowDown: here + ACROSS, ArrowUp: here - ACROSS, Home: from, End: to }[e.key];
    if (next == null) return;
    e.preventDefault();
    const n = Math.max(from, Math.min(to, next));
    if (n === here) return;
    focus.current = true;
    show(n);
    setStop(n);
  };
  const [first, till] = rowsIn(last, top, step, size.most);
  const rows = Math.ceil(last / ACROSS);
  const out = Array.from({ length: Math.min(last, till * ACROSS) - first * ACROSS }, (_, i) => first * ACROSS + i + 1);
  const cell = `type-num relative rounded-[3px] text-num ${tall ? "h-[58px]" : "grid h-12 place-items-center"}`;
  return (
    <div
      ref={box}
      data-far="part"
      data-numbers={last}
      role="group"
      aria-label="The last one you’ve seen"
      onKeyDown={onKey}
      onScroll={scrolls ? (e) => setTop(e.currentTarget.scrollTop) : undefined}
      className={`-mr-1 -mt-1.5 pr-1 ${scrolls ? `overflow-y-auto [scrollbar-width:none] overscroll-contain [mask-image:linear-gradient(#000_84%,transparent)] ${size.box}` : ""}`}
    >
      {/* (A long season's foot clears the fade.) */}
      <div className="grid grid-cols-7 gap-1" style={{ paddingTop: TOP + first * step, paddingBottom: (rows - till) * step + (scrolls ? 26 : 0) }}>
        {out.map((n) => {
          if (n > aired)
            return (
              <span key={n} aria-hidden data-to-come-episode={n} className={`${cell} grid place-items-center bg-foreground/[.07] opacity-30`}>
                {n}
              </span>
            );
          const who = at.get(n) ?? [];
          const mine = !!you && n === seen;
          return (
            <button
              key={n}
              type="button"
              data-episode={n}
              disabled={n < from || n > to}
              aria-pressed={n === seen}
              tabIndex={n === here ? 0 : -1}
              aria-label={`I’ve seen ${names?.[n] ?? epName({ episode: word }, n)}${who.length ? `. ${namesLine(who.map((p) => p.name), 12)} ${who.length === 1 ? "is" : "are"} there` : ""}`}
              onClick={() => {
                setStop(n);
                onSay(n);
              }}
              className={`nd-press ${cell} ${RING} ${n === seen ? "chosen" : n < seen ? "bg-foreground/[.2]" : "bg-foreground/[.07]"}`}
            >
              {tall ? (
                <Inside id={id} n={n} you={mine ? you : null} who={who} />
              ) : (
                <>
                  {n}
                  {who.length > 0 && (
                    <span aria-hidden data-standing={who.length} className="absolute -right-0.5 -top-1.5 flex items-center -space-x-2">
                      {who.length > 2 && <span className="type-num z-[1] mr-2 text-num-row text-foreground [text-shadow:0_1px_3px_#000]">{who.length}</span>}
                      {who.slice(0, who.length > 2 ? 1 : 2).map((p) => (
                        <Avatar key={p.id} id={p.id} name={p.name} size={20} />
                      ))}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </div>
      {last > aired && <span className="sr-only">{`${last - aired} more to come`}</span>}
    </div>
  );
}

/** A square with room for who's on it: its number, moved up for two of them side by side; or one, yours before anybody's, and how many more. */
function Inside({ id, n, you, who }: { id: string; n: number; you: { id: string; name: string } | null; who: Standing[] }) {
  const all = [...(you ? [{ ...you, seen: n }] : []), ...who];
  if (!all.length) return <span className="grid size-full place-items-center">{n}</span>;
  const shown = all.slice(0, all.length > 2 ? 1 : 2);
  return (
    <span aria-hidden data-standing={all.length} className="absolute inset-0 flex flex-col items-center justify-between pb-1.5 pt-1">
      <span className="text-num-row leading-none">{n}</span>
      <span className="flex items-center">
        {shown.map((p, i) => {
          // (Smaller where the squares are: seven across the narrowest phone.)
          const face = (
            <span className="block max-[359px]:[zoom:.79]">
              <Avatar id={p.id} name={p.name} size={28} />
            </span>
          );
          const cls = `relative block rounded-[3px] ${i ? "-ml-2 max-[359px]:-ml-3" : ""}`;
          return you && p.id === you.id ? (
            <m.span key={p.id} data-you-at={n} layoutId={`where-${id}`} transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }} className={`${cls} z-[1] shadow-[0_0_0_2px_var(--foreground)]`}>
              {face}
            </m.span>
          ) : (
            <span key={p.id} className={cls}>
              {face}
            </span>
          );
        })}
        {all.length > shown.length && <span className="ml-1 text-num-row leading-none max-[359px]:ml-0.5 max-[359px]:text-badge">+{all.length - shown.length}</span>}
      </span>
    </span>
  );
}
