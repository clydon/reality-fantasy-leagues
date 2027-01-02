"use client";

import { epName, isOneNight } from "@/lib/game/show-words";
import { useState } from "react";
import { numbersOf } from "@/lib/game/adding";
import { SeasonGrid, type Standing } from "../watching/season-grid";
import { whereCap } from "../way-in";

export type { Standing };

// How far somebody is in a show (the user, 2026-12-25: "so grandma knows"): the two answers most people have, side by side, then the season itself, a
// number an episode, and a tap on the last one you've seen. It's what keeps them unspoiled, so it's asked of every show they add (watching/add-it.tsx),
// pick on their first evening (first-run.tsx) and find on a couch or a game they join (invite.tsx). Every kind of show: a match, a special.

/** In the words on a show's poster. */
export const farOf = (seen: number, aired: number | null) => (seen <= 0 ? "Not started" : aired != null && seen >= aired ? "Caught up" : `Through Episode ${seen}`);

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
  const numbers = numbersOf(aired, total), night = isOneNight({ episode: word });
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
        {end("none", (finished && top === 1) || night ? "Haven’t seen it" : "Haven’t started", 0)}
        {end("all", night ? "Seen it" : finished ? (top === 1 ? "Seen it" : "Seen it all") : "All caught up", top)}
      </div>
      {known && numbers && (
        <>
          <div className={`flex items-center justify-between gap-3 text-row font-bold ${onDone ? "min-h-14" : "mb-2 mt-4"}`}>
            <span data-far-line aria-live="polite">{waits ? `Through ${epName({ episode: word }, seen)}` : "Or tap the last one you’ve seen"}</span>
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
          <SeasonGrid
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
