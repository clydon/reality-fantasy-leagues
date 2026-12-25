"use client";

import { useSyncExternalStore } from "react";

// Somebody else's watch along, come by its four letters (docs/design-round/one-room-shape.md, step 3; server/letters.ts). What this phone says where a couch's id
// would go, since it's never told whose couch it is: a pass, for that one game, from the door (welcome/letters-door.tsx) till it's left or the server says that's
// it. It's no use to any other account.

const KEY = "gys-passes";
/** The letters are over by then, whatever the game's doing (server/letters.ts OLDEST). */
const FOR_MS = 12 * 3_600_000;

export interface Pass {
  pass: string;
  league: string;
  event: string;
  /** "Bills at Chiefs", and whose letters they were: for the way back in. */
  name: string;
  by: { userId: string; name: string; face: string | null; colour: string | null };
  /** When it was given. */
  at: number;
}

const NONE: Pass[] = [];
const listeners = new Set<() => void>();
let kept: Pass[] | null = null;

function all(): Pass[] {
  if (kept) return kept;
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Pass[];
    kept = Array.isArray(x) ? x.filter((p) => typeof p?.pass === "string" && typeof p.event === "string" && typeof p.by?.name === "string" && Date.now() - p.at < FOR_MS) : NONE;
  } catch {
    // Storage off, or something else's: none.
    kept = NONE;
  }
  return kept;
}
function put(list: Pass[]) {
  kept = list;
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {
    // It holds for as long as the page is open.
  }
  listeners.forEach((l) => l());
}

export const keepPass = (p: Omit<Pass, "at">) => put([...all().filter((x) => x.event !== p.event), { ...p, at: Date.now() }]);
export const dropPass = (event: string) => all().some((p) => p.event === event) && put(all().filter((p) => p.event !== event));

function subscribe(l: () => void) {
  // Let in, or left, in another tab.
  const elsewhere = (e: StorageEvent) => {
    if (e.key !== null && e.key !== KEY) return;
    kept = null;
    l();
  };
  listeners.add(l);
  window.addEventListener("storage", elsewhere);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", elsewhere);
  };
}
/** The pass this phone holds for a game's watch along, or null: your couch's own, or nobody's. */
export const usePass = (event: string): Pass | null => useSyncExternalStore(subscribe, () => all().find((p) => p.event === event) ?? null, () => null);
/** The last one it was given. */
export const useLastPass = (): Pass | null => useSyncExternalStore(subscribe, () => all().at(-1) ?? null, () => null);

/** A room as a phone asks for it: a couch's id, or a pass. (`roomUrl` in data.ts says which it is.) */
export const byPass = (p: Pass) => `pass:${p.pass}`;
export const passOf = (room: string): string | null => (room.startsWith("pass:") ? room.slice(5) : null);
