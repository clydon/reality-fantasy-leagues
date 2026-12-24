"use client";

import { faceSeed } from "@/lib/faces";
import { colourOf } from "@/lib/people";
import { faceUri } from "../ui/face-art";

/** Somebody on an invite, by the face they chose. Theirs isn't one any home of the reader's knows, and a photo is their couch's to see: then, their initial. */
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
      const seed = m.face ? faceSeed(m.userId, m.face) : null;
      return (
        <span
          key={m.userId}
          data-face-of={m.userId}
          className={`type-num grid place-items-center overflow-hidden rounded-[3px] text-[16px] text-[#121018] ${apart ? "" : `shadow-[0_0_0_2px_var(--card)] ${i ? "-ml-1.5" : ""}`}`}
          style={{ width: size, height: size, background: colourOf(m.userId, m.colour) }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a face drawn here from its seed (a data URL), nothing fetched */}
          {seed ? <img src={faceUri(seed)} alt="" className="size-full" /> : m.name.slice(0, 1).toUpperCase()}
        </span>
      );
    })}
  </span>
);
