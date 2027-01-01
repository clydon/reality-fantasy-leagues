"use client";

import { useSyncExternalStore } from "react";
import { later } from "../later";
import type { SipGround } from "./ground";
import type { SipPlace } from "./table";

// Take a sip's list over whatever it was opened from (Tonight, a real game's page, a watch along's Make a game): one of it, in the signed-in layout. Start a game has it as a page of its own
// (src/new/start/start.tsx).

export interface SipTarget {
  place: SipPlace;
  /** "Survivor", "Bengals at Colts". */
  name: string;
  /** Which one: "Episode 8", "Sunday". */
  when: string;
  on: SipGround;
}

const SipList = later("sip", () => import("./list-page").then((m) => m.SipList), () => null);

let now: { target: SipTarget | null; open: boolean } = { target: null, open: false };
const ears = new Set<() => void>();
const set = (next: typeof now) => {
  now = next;
  ears.forEach((f) => f());
};
const listen = (f: () => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};
const NONE = now;

export function openSip(target: SipTarget) {
  void SipList.bring();
  set({ target, open: true });
}

export function SipSheets() {
  const { target, open } = useSyncExternalStore(listen, () => now, () => NONE);
  return target && <SipList {...target} open={open} onClose={() => set({ target, open: false })} />;
}
