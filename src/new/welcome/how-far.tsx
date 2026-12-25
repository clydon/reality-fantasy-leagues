"use client";

import { useEffect, useRef, useState } from "react";
import { GROUP, ROW } from "../couch/gallery-bold/parts";
import { Stepper } from "../ui/parts";
import { whereCap } from "../way-in";

// How far somebody new is in a show, asked in words (docs/PLAN-front-door.md part 2): caught up, partway, or not started. It's what keeps them
// unspoiled, so it's asked of every show they pick (first run) and every one on a couch they join (an invite), and nothing's assumed.

/** In the words on a show's poster. */
export const farOf = (seen: number, aired: number | null) => (seen <= 0 ? "Not started" : aired != null && seen >= aired ? "Caught up" : `Through Episode ${seen}`);

/** `aired`: how many are out (null: a finished season whose length isn't known). `said`: they've answered. `onDone`: the answer's whole (a stepper has
 *  its own Done). */
export function FarChoices({ label, aired, finished = false, seen, said, onSay, onDone, word = "Episode" }: { label: string; aired: number | null; finished?: boolean; seen: number; said: boolean; onSay: (seen: number) => void; /** None where a button of the page's own finishes it (Add a show). */ onDone?: (seen: number) => void; /** What the show calls one. */ word?: string }) {
  const [part, setPart] = useState(said && seen > 0 && (aired == null || seen < aired));
  // Partway opens in its button's place: whoever tapped it by keyboard goes on from there.
  const [opened, setOpened] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (opened) row.current?.querySelector<HTMLElement>("button:not([disabled])")?.focus({ preventScroll: true });
  }, [opened]);
  const top = whereCap(aired);
  const known = aired != null;
  const at = Math.max(1, seen);
  const say = (n: number) => (onSay(n), onDone?.(n));
  const choice = (key: string, title: string, on: boolean, go: () => void, aside?: string) => (
    <button key={key} type="button" data-far={key} data-where-up-to-date={(key === "all" && !onDone) || undefined} aria-pressed={on} onClick={go} className={`${ROW} min-h-[52px] text-left text-row font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${on ? "bg-foreground/[0.1]" : "active:bg-foreground/[0.05]"}`}>
      <span className="min-w-0 flex-1">{title}</span>
      {aside && <span className="type-small font-normal text-muted-foreground">{aside}</span>}
    </button>
  );
  return (
    <div className={GROUP} role="group" aria-label={`How far are you in ${label}?`}>
      {choice("all", finished ? "I’ve seen it all" : "All caught up", said && !part && seen >= top, () => (setPart(false), say(top)), known ? `${aired} ${word.toLowerCase()}${aired === 1 ? "" : "s"}${finished ? "" : " so far"}` : undefined)}
      {(!known || aired > 1) &&
        (part ? (
          <div ref={row} data-far="part" className={`${ROW} min-h-[60px] bg-foreground/[0.1] py-2 text-row font-semibold`}>
            <span className="min-w-0 flex-1">Through {word} {at}</span>
            <Stepper value={at} max={known ? Math.max(1, aired - 1) : top} label={label} onChange={(k) => onSay(Math.max(1, k))} />
            {onDone && (
              <button type="button" data-far-done onClick={() => say(at)} className="nd-press ml-1 h-11 flex-none rounded-[3px] bg-foreground px-3.5 type-button text-background">
                Done
              </button>
            )}
          </div>
        ) : (
          choice("some", "Partway", false, () => (setOpened(true), setPart(true), onSay(known ? Math.max(1, Math.ceil(aired / 2)) : 1)))
        ))}
      {choice("none", "Haven’t started", said && !part && seen === 0, () => (setPart(false), say(0)))}
    </div>
  );
}
