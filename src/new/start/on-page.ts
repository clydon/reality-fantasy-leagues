"use client";

import { createContext, useContext } from "react";
import type { Would } from "@/lib/game/what-if-words";

// Start a game's wall standing on a page, where it's opened over one (the Games page: src/new/play/new-game.tsx). It's the same wall either way (show-wall.tsx, sport-wall.tsx, stop.tsx): on a
// page it has no head and no Back of its own, since the page has; its foot is the page's; how long is said and not drawn, and every so many of its pictures is a wide one, down a longer page than
// the wall alone. What a tap opens is over the page as ever.

export interface OnPage {
  /** How a kind would be going for the couch, by the kind: said in place of its own line. */
  would: ReadonlyMap<string, Would>;
  /** What the foot's Shuffle does there, where the page has its own (play/surprise.tsx). */
  shuffle?: () => void;
}
/** One of these at random, and none twice till they've all been: a shuffle that dealt the same one again looked broken (the user, 2026-12-26: "I feel like I've seen repeats"). */
const been = new Map<string, string[]>();
export function dealt<K extends { id: string }>(where: string, kinds: K[]): K | null {
  let had = (been.get(where) ?? []).filter((id) => kinds.some((k) => k.id === id));
  if (had.length >= kinds.length) had = had.slice(-1);
  const left = kinds.filter((k) => !had.includes(k.id) || kinds.length === 1);
  const k = left[Math.floor(Math.random() * left.length)] ?? null;
  if (k) been.set(where, [...had, k.id]);
  return k;
}
const Page = createContext<OnPage | null>(null);
export const OnPageProvider = Page.Provider;
/** The page it's on; null where it's over one. */
export const useOnPage = (): OnPage | null => useContext(Page);
