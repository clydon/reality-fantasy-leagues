"use client";

import { useSyncExternalStore } from "react";
import { later } from "../later";
import type { SipGround } from "./ground";
import type { SipPlace } from "./table";

// Take a sip's deal over whatever it was opened from inside a watch along (its Make a game, on a show or a real game): one of it, in the signed-in layout. Start a game has it as a page of its own
// (src/new/start/start.tsx).

export interface SipTarget {
  place: SipPlace;
  name: string;
  when: string;
  on: SipGround;
  /** The couch's people, for a colour each. */
  couch: { id: string; name: string }[];
  /** Where you are in it, asked as it's needed; null from outside its watch along. */
  at: () => number | null;
  onWatch: () => void;
}

const SipDeal = later("sip", () => import("./deal-page").then((m) => m.SipDeal), () => null);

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
  void SipDeal.bring();
  set({ target, open: true });
}

export function SipSheets() {
  const { target, open } = useSyncExternalStore(listen, () => now, () => NONE);
  if (!target) return null;
  const close = () => set({ target, open: false });
  return <SipDeal {...target} open={open} onClose={close} onWatch={() => (close(), target.onWatch())} />;
}
