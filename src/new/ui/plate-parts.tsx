"use client";

// The name plate's parts (the reveal's first: "Missing some name plates that would go well here", the user, 2026-11-19), shared so a
// player anywhere is the same plate: a face over a caption strip, their group's colour (a tribe's, a team's) on its angled end, and a
// tag on the photo's corner (a fate: Out, Survived; a player's status: Out, Questionable). It builds like a broadcast lower third
// (new.css nd-plate, nd-strip, nd-wedge, nd-fate-tag): the photo comes up, the strip wipes across, the colour lands last.

import type { ReactNode } from "react";
import { Face } from "../show/parts";
import { teamBg } from "@/lib/sports/team-badge";

/** A plate's angled end in its group's colour (DESIGN.md's Tags Not Fills: the colour is the plate's end, never its fill). */
export function Wedge({ colour, wide }: { colour?: string | null; wide?: boolean }) {
  if (!colour) return null;
  return (
    <i
      aria-hidden
      data-wedge={colour}
      className={`nd-wedge absolute inset-y-0 right-0 ${wide ? "w-[22px] [clip-path:polygon(11px_0,100%_0,100%_100%,0_100%)]" : "w-[14px] [clip-path:polygon(7px_0,100%_0,100%_100%,0_100%)]"}`}
      style={{ background: colour }}
    />
  );
}

/** A plate's tag on its photo's corner, wiped on once the plate is up: Out (red: someone leaving), Survived and Back (teal), Ep 4 (quiet). */
export function FateTag({ tone, big, children }: { tone: "live" | "good" | "quiet"; big?: boolean; children: ReactNode }) {
  const fill = tone === "live" ? "bg-live text-live-foreground" : tone === "good" ? "bg-good text-good-foreground" : "bg-quiet-tag text-quiet-tag-foreground";
  return (
    <span className="nd-fate-tag absolute bottom-0 left-0 flex">
      <span className={`type-caption tracking-[0.04em] [clip-path:polygon(0_0,100%_0,calc(100%_-_9px)_100%,0_100%)] ${big ? "py-1.5 pl-3 pr-6 text-[17px]" : "py-[3px] pl-2 pr-4 text-[12px]"} ${fill}`}>
        {children}
      </span>
    </span>
  );
}

/** An athlete's name as a scoreboard writes it on a plate: their surname, past a suffix ("Deebo Samuel Sr." is Samuel). */
export const surname = (name: string) => {
  const w = name.trim().split(/\s+/);
  const last = w.length > 1 && /^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w[w.length - 1]) ? w[w.length - 2] : w[w.length - 1];
  return last ?? name;
};

/**
 * A player's name plate: their headshot (else their initial on a tile) over a strip with their surname and position, their team's
 * colour on its end, and their status tagged on the photo. `i`: their place in a row, for the stagger.
 */
export function PlayerPlate({ name, photo, position, colour, tag, i = 0 }: { name: string; photo: string | null; position: string | null; colour: string | null; tag: { tone: "live" | "quiet"; text: string } | null; i?: number }) {
  return (
    <div data-player-plate={name} className="nd-plate min-w-0" style={{ ["--i" as string]: i }}>
      <div className="relative overflow-hidden rounded-t-[3px] bg-secondary">
        <Face src={photo} name={name} className="aspect-[4/5] w-full object-cover text-[26px]" />
        {tag && <FateTag tone={tag.tone}>{tag.text}</FateTag>}
      </div>
      <div className="nd-strip relative flex h-[26px] items-center gap-1 overflow-hidden rounded-b-[3px] bg-plate pl-1.5 pr-[17px] text-plate-foreground">
        <b className="type-caption truncate text-body-small leading-none">{surname(name)}</b>
        {position && <span className="type-caption flex-none text-[11.5px] leading-none text-plate-muted">{position}</span>}
        <Wedge colour={colour ? teamBg(colour) : null} />
      </div>
    </div>
  );
}
