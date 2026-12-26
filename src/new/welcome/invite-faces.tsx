"use client";

import { faceSeed } from "@/lib/faces";
import { colourOf, initialOf, inkOn } from "@/lib/people";
import { faceUri } from "../ui/face-art";

/** Somebody on an invite, by their face as it's drawn (null: the one their id is dealt). Theirs isn't one any home of the reader's knows; and a photo is their couch's to see,
 *  so nobody here is told there is one. */
export interface InviteFace {
  userId: string;
  name: string;
  face?: string | null;
  colour?: string | null;
}

/** Who's on an invite, for somebody with no home of their own that knows them. `apart`: side by side, not overlapping. */
export const Faces = ({ people, size = 34, apart }: { people: InviteFace[]; size?: number; apart?: boolean }) => (
  <span className={`flex flex-none ${apart ? "gap-1" : ""}`} aria-hidden>
    {people.map((m, i) => {
      const seed = faceSeed(m.userId, m.face), colour = colourOf(m.userId, m.colour);
      return (
        <span
          key={m.userId}
          data-face-of={m.userId}
          data-seed={seed ?? undefined}
          className={`type-num grid place-items-center overflow-hidden rounded-[3px] text-body ${apart ? "" : `shadow-[0_0_0_2px_var(--card)] ${i ? "-ml-1.5" : ""}`}`}
          style={{ width: size, height: size, background: colour, color: inkOn(colour) }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a face drawn here from its seed (a data URL), nothing fetched */}
          {seed ? <img src={faceUri(seed, colour, size)} alt="" className="size-full" /> : initialOf(m.name)}
        </span>
      );
    })}
  </span>
);
