"use client";

import { createContext, useContext } from "react";

/** From one of the lab's screens to another, where it's a page to tap through (try.tsx); nowhere, where it's a picture. */
export type Q = Record<string, string | undefined>;
export interface Going {
  go: (q: Q) => void;
  back: () => void;
  /** It goes somewhere: what's changed is kept from screen to screen. */
  live: boolean;
}
export const Go = createContext<Going>({ go: () => {}, back: () => {}, live: false });
export const useGo = () => useContext(Go);
