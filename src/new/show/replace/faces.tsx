"use client";

import { ArrowRight } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Avatar } from "../../ui/bars";
import { FitName } from "../../ui/fit-line";
import { Face } from "../parts";
import type { Friend, Place, Someone } from "./types";

// The faces a replacement is drawn with, one way each everywhere (docs/design-round/replacements-spec.md): somebody who's out is grey with the red stroke the
// Games tab's hands already wear (show/us/hands.tsx); whoever's in for them is in colour, with your white rule along the top; a friend who could still pick
// them first is that friend's face on the photo, and so is a friend who has them too.

/** The stroke through somebody who's out. */
const Stroke = () => <i aria-hidden className="absolute inset-x-[-15%] top-1/2 block h-[2.5px] -rotate-[24deg] bg-live" />;

/** Somebody's photo, square, at any size. `out`: gone. */
export function Head({ who, size, out = false, className = "" }: { who: Someone; size: number; out?: boolean; className?: string }) {
  return (
    <span className={`relative block flex-none overflow-hidden rounded-[3px] ${className}`} style={{ width: size, height: size }}>
      <Face src={who.photo} name={who.name} className={`size-full text-row ${out ? "opacity-50 grayscale" : ""}`} />
      {out && <Stroke />}
    </span>
  );
}

/** Friends' faces standing on a photo's corner: who has them too, or who could still pick them. */
export function On({ who, size = 22, ground = "var(--card)" }: { who: Friend[]; size?: number; ground?: string }) {
  return (
    <span aria-hidden className="absolute -bottom-1 -right-1 flex">
      {who.slice(0, 3).map((f, i) => (
        <span key={f.id} className={`rounded-[3px] ${i ? "-ml-1.5" : ""} ${f.you ? "outline-2 outline-foreground" : ""}`} style={{ boxShadow: `0 0 0 2px ${ground}` }}>
          <Avatar id={f.id} name={f.name} size={size} />
        </span>
      ))}
    </span>
  );
}

/** Carter, grey, then who's in for them: what a replacement is, with no words. */
export function InFor({ out, now, size = 40 }: { out: Someone; now?: Someone | null; size?: number }) {
  return (
    <span className="flex flex-none items-center gap-1.5" aria-hidden>
      <Head who={out} size={size} out />
      <ArrowRight className="size-3.5 flex-none text-muted-foreground" />
      {now ? <Head who={now} size={size} /> : <span className="grid flex-none place-items-center rounded-[3px] bg-background outline-[1.5px] -outline-offset-[1.5px] outline-edge" style={{ width: size, height: size }} />}
    </span>
  );
}

const LEAST = 11;

/** Your team in a line, a place whose person is out among them: the one thing on it that's different. Tiles share the width and never pass `size`; with a
 *  phone's text set large enough that two names would meet, they widen to the longest name and go on to a second line. */
export function TeamLine({ team, places }: { team: Someone[]; places: Place[] }) {
  const n = team.length + places.length;
  // Three or four stand large; five or six share the width.
  const size = n <= 4 ? 76 : 62;
  const list = useRef<HTMLUListElement>(null);
  const [wide, setWide] = useState(0);
  const names = [...places.map((p) => (p.now ?? p.out).name), ...team.map((t) => t.name)];
  const key = names.join("|");
  useLayoutEffect(() => {
    const longest = () => setWide(Math.ceil(Math.max(0, ...[...(list.current?.querySelectorAll<HTMLElement>("[data-measure]") ?? [])].map((e) => e.offsetWidth))));
    longest();
    let on = true;
    void document.fonts?.ready.then(() => on && longest());
    return () => {
      on = false;
    };
  }, [key]);
  const column = wide > size ? `${wide}px` : `minmax(0, ${size}px)`;
  const tile = (key: string, photo: ReactNode, name: string, more: { state?: string; muted?: boolean } = {}) => (
    <li key={key} data-place={more.state} className="flex min-w-0 flex-col items-center gap-1.5">
      <span className="relative block aspect-square w-full" style={{ maxWidth: size }}>
        {photo}
      </span>
      <span className={`relative w-full text-center text-detail font-semibold leading-tight ${more.muted ? "text-muted-foreground" : ""}`}>
        <FitName px={13}>{name}</FitName>
        <span data-measure aria-hidden className="invisible absolute left-0 top-0 whitespace-nowrap" style={{ fontSize: LEAST }}>
          {name}
        </span>
      </span>
    </li>
  );
  return (
    <ul ref={list} data-team-line={n} className="grid gap-x-2.5 gap-y-3" style={{ gridTemplateColumns: wide > size ? `repeat(auto-fill, ${column})` : `repeat(${n}, ${column})` }}>
      {places.map((p) =>
        p.now
          ? tile(
              p.out.id,
              <span key={p.now.id} className="chip-land relative block size-full">
                <Face src={p.now.photo} name={p.now.name} className="size-full rounded-[3px] text-row" />
                <i aria-hidden className="absolute inset-x-0 top-0 h-[3px] rounded-t-[3px] bg-foreground" />
                {p.unless ? <On who={[p.unless]} /> : p.with?.length ? <On who={p.with} /> : null}
              </span>,
              p.now.name,
              { state: p.unless ? "unless" : "in" }
            )
          : tile(
              p.out.id,
              <span className="relative block size-full overflow-hidden rounded-[3px] shadow-[inset_0_0_0_2px_var(--edge)]">
                <Face src={p.out.photo} name={p.out.name} className="size-full text-row opacity-45 grayscale" />
                <Stroke />
              </span>,
              p.out.name,
              { state: "empty", muted: true }
            )
      )}
      {team.map((x) => tile(x.id, <Face src={x.photo} name={x.name} className="size-full rounded-[3px] text-row" />, x.name))}
    </ul>
  );
}
