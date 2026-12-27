"use client";

import { useCallback, useRef } from "react";
import { backs, type Back } from "@/lib/rejoin";
import { choseCouchSince, chooseWith } from "@/lib/sports/lobbies";
import { useBacks } from "../ui/rejoin";

// Back into the lobby or room you were in for a game (lib/rejoin.ts), from wherever the app offers to watch that game along.

/** That one, for a button that would otherwise start or join: not where they've gone over to their couch since, which is then what the button is. */
export const backFor = (all: readonly Back[], event: string | undefined): Back | null => all.find((b) => b.event === event && !choseCouchSince(b.event, b.at)) ?? null;
export const useBack = (event: string | undefined): Back | null => backFor(useBacks(), event);
/** As it is this moment, for a tap. */
export const backNow = (event: string): Back | null => backFor(backs(), event);

/** Straight in, to a page of its own, so Back comes here. */
export function useRejoin() {
  const out = useRef(0);
  return useCallback((b: Back) => {
    // A second tap on its way out does nothing. (By the clock: come back to as the browser kept it, this page is still the same one.)
    if (performance.now() - out.current < 1500 && out.current) return;
    out.current = performance.now();
    chooseWith(b.event, b.open ? "all" : "room");
    window.location.assign(b.href);
  }, []);
}
