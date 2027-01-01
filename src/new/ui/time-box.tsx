"use client";

import type { ComponentPropsWithoutRef } from "react";
import { typedTime } from "@/lib/game/watch-along";

/** Everywhere a time's typed, a show's or a game's clock: digits alone from a number pad, which has no colon, and the colons go in by themselves as they're
 *  typed ("10215" is 1:02:15). `most`: how many there can be (a game's clock has four). Tapped, what's in it is picked out, so typing takes its place. */
export function TimeBox({ onChange, most, style, ...rest }: Omit<ComponentPropsWithoutRef<"input">, "onChange" | "type" | "inputMode"> & { value: string; onChange: (v: string) => void; most?: number }) {
  return (
    <input
      autoComplete="off"
      enterKeyHint="done"
      onFocus={(e) => e.target.select()}
      {...rest}
      inputMode="numeric"
      onChange={(e) => onChange(typedTime(e.target.value, most))}
      // Its size inline: the phones' 16px rule for fields (globals.css, against iOS's zoom) sits outside Tailwind's layers.
      style={{ fontSize: 22, ...style }}
    />
  );
}
