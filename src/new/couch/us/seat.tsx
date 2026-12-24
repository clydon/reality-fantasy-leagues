"use client";

import { Avatar } from "../../ui/bars";

/** Somebody's face on a Games tab; yours ringed, as wherever a few of you stand together (ui/bars.tsx Faces), so your own line is found first. */
export const Seat = ({ id, name, you, size }: { id: string; name: string; you?: boolean; size: number }) => (
  <span className={`block flex-none rounded-[3px] ${you ? "outline-2 outline-foreground" : ""}`} data-ringed={you || undefined}>
    <Avatar id={id} name={name} size={size} />
  </span>
);
