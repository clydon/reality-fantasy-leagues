"use client";

import { createContext, useContext } from "react";
import type { Would } from "@/lib/game/what-if-words";

// Start a game's wall standing on a page, where it's opened over one (the Games page: src/new/play/new-game.tsx). It's the same wall either way (show-wall.tsx, sport-wall.tsx, stop.tsx): on a
// page it has no head and no Back of its own, since the page has; its foot is the page's; how long is said and not drawn, and every so many of its pictures is a wide one, down a longer page than
// the wall alone. What a tap opens is over the page as ever.

export interface OnPage {
  /** How a kind would be going for the couch, by the kind: said in place of its own line. */
  would: ReadonlyMap<string, Would>;
}
const Page = createContext<OnPage | null>(null);
export const OnPageProvider = Page.Provider;
/** The page it's on; null where it's over one. */
export const useOnPage = (): OnPage | null => useContext(Page);
