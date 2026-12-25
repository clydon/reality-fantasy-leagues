"use client";

import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ACROSS, numbersOf, rowsIn, standing } from "@/lib/game/adding";
import { Avatar } from "../ui/bars";
import { whereCap } from "../way-in";

// How far somebody is in a show (the user, 2026-12-25: "so grandma knows"): the two answers most people have, side by side, then the season itself, a
// number an episode, and a tap on the last one you've seen. It's what keeps them unspoiled, so it's asked of every show they add (watching/add-it.tsx),
// pick on their first evening (first-run.tsx) and find on a couch or a game they join (invite.tsx). Every kind of show: a match, a special.

/** In the words on a show's poster. */
export const farOf = (seen: number, aired: number | null) => (seen <= 0 ? "Not started" : aired != null && seen >= aired ? "Caught up" : `Through Episode ${seen}`);

/** Somebody else on it, and the last one they've seen: only who you may already see (never somebody who watches it privately). */
export interface Standing {
  id: string;
  name: string;
  seen: number;
}

/** A number's height and the gap under it. */
const TALL = 48;
const STEP = TALL + 4;
/** Room over the first row, for the faces standing on it. */
const TOP = 6;
/** A long season in its own place: four rows and half of one, which says there's more; three and a half on a phone that hasn't the room, two and a half
 *  on a short one, so what's under it stays in sight. */
const SHORT = "h-[238px] [@media(max-height:800px)]:h-[186px] [@media(max-height:680px)]:h-[134px]";

const RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

/** `aired`: how many are out (null: a finished season whose length isn't known: the two answers). `total`: how many it has. `said`: they've answered.
 *  `onDone`: the answer's whole, where no button of the page's own finishes it: an answer goes on at once, a number waits for its Done, as a slip there
 *  could show them what they haven't seen. `names`: what one's called aloud ("Game 4: Rays at Brewers"). */
export function FarChoices({
  label,
  aired,
  total,
  finished = false,
  seen,
  said,
  onSay,
  onDone,
  word = "Episode",
  names,
  people = [],
}: {
  label: string;
  aired: number | null;
  total?: number | null;
  finished?: boolean;
  seen: number;
  said: boolean;
  onSay: (seen: number) => void;
  onDone?: (seen: number) => void;
  word?: string;
  names?: Record<number, string>;
  people?: Standing[];
}) {
  const top = whereCap(aired);
  const known = aired != null;
  const numbers = numbersOf(aired, total);
  // A number tapped and not finished with yet, where there's a Done to finish it.
  const [tapped, setTapped] = useState(false);
  const waits = !!onDone && !!numbers && seen > 0 && (tapped || (said && seen < top));
  // An answer brings a long season to where it leaves you.
  const [go, setGo] = useState(0);
  const end = (key: "none" | "all", name: string, n: number) => {
    const on = said && !(tapped && onDone) && (n === 0 ? seen === 0 : seen >= top);
    return (
      <button
        type="button"
        data-far={key}
        data-where-up-to-date={(key === "all" && !onDone) || undefined}
        aria-pressed={on}
        onClick={() => {
          setTapped(false);
          setGo(go + 1);
          onSay(n);
          onDone?.(n);
        }}
        className={`nd-press flex h-14 items-center justify-center rounded-[4px] px-2 text-center text-row font-bold leading-tight ${RING} ${on ? "chosen" : "bg-foreground/[.07]"}`}
      >
        {name}
      </button>
    );
  };
  return (
    <div role="group" aria-label={`How far are you in ${label}?`}>
      <div className="grid grid-cols-2 gap-1.5">
        {end("none", "Haven’t started", 0)}
        {end("all", finished ? "Seen it all" : "All caught up", top)}
      </div>
      {known && numbers && (
        <>
          <div className={`flex items-center justify-between gap-3 text-row font-bold ${onDone ? "min-h-14" : "mb-2 mt-4"}`}>
            <span data-far-line aria-live="polite">{waits ? `Through ${word} ${seen}` : "Or tap the last one you’ve seen"}</span>
            {waits ? (
              <button type="button" data-far-done onClick={() => onDone(seen)} className={`nd-press h-11 flex-none rounded-[3px] bg-chyron px-4 type-button text-chyron-foreground ${RING}`}>
                Done
              </button>
            ) : (
              numbers.toCome > 0 && (
                <span data-to-come className="type-small flex flex-none items-baseline gap-1 font-semibold text-muted-foreground">
                  <span className="type-num text-body">{numbers.toCome}</span> to come
                </span>
              )
            )}
          </div>
          <Numbers
            {...numbers}
            aired={aired}
            seen={seen}
            word={word}
            names={names}
            people={people}
            go={go}
            onSay={(n) => {
              setTapped(true);
              onSay(n);
            }}
          />
        </>
      )}
    </div>
  );
}

/** The season, a number an episode: the ones you've seen are lit up to the last, the ones to come only said. A tap, or the arrows. */
function Numbers({ last, scrolls, aired, seen, word, names, people, go, onSay }: { last: number; scrolls: boolean; aired: number; seen: number; word: string; names?: Record<number, string>; people: Standing[]; go: number; onSay: (n: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const at = useMemo(() => standing(people, aired), [people, aired]);
  // The arrows' place in it: one stop for the Tab key, however many there are.
  const [stop, setStop] = useState<number | null>(null);
  const here = Math.min(aired, stop ?? Math.max(1, seen));
  const focus = useRef(false);
  /** Scrolled in its own place, so `n` is in sight with a row either side. */
  const show = (n: number) => {
    const el = box.current;
    if (!el || !scrolls) return;
    const y = Math.floor((n - 1) / ACROSS) * STEP;
    if (y < el.scrollTop + STEP / 2 || y + STEP > el.scrollTop + el.clientHeight - STEP / 2) el.scrollTop = Math.max(0, y - el.clientHeight / 2 + STEP / 2);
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
    const to = { ArrowRight: here + 1, ArrowLeft: here - 1, ArrowDown: here + ACROSS, ArrowUp: here - ACROSS, Home: 1, End: aired }[e.key];
    if (to == null) return;
    e.preventDefault();
    const n = Math.max(1, Math.min(aired, to));
    if (n === here) return;
    focus.current = true;
    show(n);
    setStop(n);
  };
  const [from, till] = rowsIn(last, top, STEP, 238);
  const rows = Math.ceil(last / ACROSS);
  const out = Array.from({ length: Math.min(last, till * ACROSS) - from * ACROSS }, (_, i) => from * ACROSS + i + 1);
  return (
    <div
      ref={box}
      data-far="part"
      data-numbers={last}
      role="group"
      aria-label="The last one you’ve seen"
      onKeyDown={onKey}
      onScroll={scrolls ? (e) => setTop(e.currentTarget.scrollTop) : undefined}
      className={`-mr-1 -mt-1.5 pr-1 ${scrolls ? `overflow-y-auto [scrollbar-width:none] overscroll-contain [mask-image:linear-gradient(#000_84%,transparent)] ${SHORT}` : ""}`}
    >
      {/* (A long season's foot clears the fade.) */}
      <div className="grid grid-cols-7 gap-1" style={{ paddingTop: TOP + from * STEP, paddingBottom: (rows - till) * STEP + (scrolls ? 26 : 0) }}>
        {out.map((n) => {
          if (n > aired)
            return (
              <span key={n} aria-hidden data-to-come-episode={n} className="type-num grid h-12 place-items-center rounded-[3px] bg-foreground/[.07] text-num opacity-30">
                {n}
              </span>
            );
          const who = at.get(n) ?? [];
          return (
            <button
              key={n}
              type="button"
              data-episode={n}
              aria-pressed={n === seen}
              tabIndex={n === here ? 0 : -1}
              aria-label={`I’ve seen ${names?.[n] ?? `${word} ${n}`}${who.length ? `. ${who.map((p) => p.name).join(" and ")} ${who.length === 1 ? "is" : "are"} there` : ""}`}
              onClick={() => {
                setStop(n);
                onSay(n);
              }}
              className={`nd-press type-num relative grid h-12 place-items-center rounded-[3px] text-num ${RING} ${n === seen ? "chosen" : n < seen ? "bg-foreground/[.2]" : "bg-foreground/[.07]"}`}
            >
              {n}
              {who.length > 0 && (
                <span aria-hidden data-standing={who.length} className="absolute -right-0.5 -top-1.5 flex items-center -space-x-2">
                  {who.length > 2 && <span className="type-num z-[1] mr-2 text-num-row text-foreground [text-shadow:0_1px_3px_#000]">{who.length}</span>}
                  {who.slice(0, who.length > 2 ? 1 : 2).map((p) => (
                    <Avatar key={p.id} id={p.id} name={p.name} size={20} />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {last > aired && <span className="sr-only">{`${last - aired} more to come`}</span>}
    </div>
  );
}
