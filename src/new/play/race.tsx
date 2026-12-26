"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { placed, shownOf, type RaceSeat } from "@/lib/game/game-race";
import { Avatar } from "../ui/bars";

const SIZE = 30;
/** Between two level: yours has a ring to keep clear of. */
const GAP = 6;
/** Where the count of the rest stands, at the start. */
const COUNT = 38;

/** Everybody in a game on one line, by what it's won on: whoever's first at its end, you ringed and in front (lib/game/game-race.ts has who stands where). `me`: your account, for your own
 *  face on a seat you share. */
export function Race({ race, me }: { race: RaceSeat[]; me: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  // As wide as its card is, which is known only once it's up; before that, a phone's.
  const [width, setWidth] = useState(276);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setWidth(el.clientWidth || 276);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { shown, more } = shownOf(race, Math.min(8, Math.floor((width + GAP) / (SIZE + GAP))));
  const on = placed(shown, { width, size: SIZE, gap: GAP, from: more ? COUNT : 0 });
  const names = race.map((r) => (r.you ? "you" : r.name)).join(", ");
  return (
    <span ref={ref} data-race={race.length} role="img" aria-label={`In order: ${names}`} className="relative block h-[30px]">
      <i aria-hidden className="absolute right-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-foreground/15" style={{ left: more ? COUNT : 0 }} />
      {more > 0 && <b data-race-more={more} aria-hidden className="type-num absolute left-0 top-0 grid h-[30px] place-items-center text-row font-semibold text-muted-foreground">+{more}</b>}
      {on.map(({ seat, x }) => (
        <span key={seat.id} data-at={seat.you ? "you" : seat.id} className={`absolute top-0 block rounded-[3px] ${seat.you ? "z-10 outline-2 outline-offset-1 outline-foreground" : ""}`} style={{ left: x }}>
          <span className={`block ${seat.out ? "opacity-45 grayscale" : ""}`}>
            <Avatar id={seat.you ? me : seat.id} name={seat.name} size={SIZE} bot={seat.bot} />
          </span>
        </span>
      ))}
    </span>
  );
}
