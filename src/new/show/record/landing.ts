"use client";

// What moves on the Episodes tab, and when (docs/design-round/episodes-round2.md §5; docs/PLAN-episodes-tab.md part 4). Two things, both news:
//
//   A fix lands. The record has it first: the wrong line lifts out, the number rolls. The word follows ("Being checked" turns to "Fixed"),
//   so nobody reads Fixed over a number that's still wrong. 900 ms in all, from the moment the record is in.
//   An episode arrives: the first time it's news to you on this device, and never again (`useArrival`).
import { useCallback, useEffect, useMemo, useState } from "react";
import { motionLoaded, useReducedMotion } from "@/components/motion";
import { useMe } from "../../session";
import type { FixView } from "../../data";
import { heldOrder, knownOf, saidOf, type Known } from "./fixes";

/** The beat between the record and the word: the wrong line is out and the number has nearly settled. */
export const WORD_MS = 620;
/** A record that never comes back doesn't keep the word waiting for good. */
const STUCK_MS = 8000;
const NONE: FixView[] = [];

/** The season's fixes for the page to say, each settled one a beat after the record that has it. `record`: read again (joining a read that's
 *  under way); `everything`: the rest of the app's reads, which a fix found here has changed too. */
export function useLanding(fixes: FixView[] | undefined, record: () => Promise<unknown>, everything: () => Promise<unknown>): FixView[] {
  const calm = !!useReducedMotion();
  const [known, setKnown] = useState<Known | null>(null);
  const now = fixes ? knownOf(fixes, known) : known;
  if (now !== known) setKnown(now);
  const waiting = (fixes ?? []).filter((f) => f.state === "fixed" && !!now && !now.said.includes(f.id)).map((f) => f.id);
  const key = waiting.join();
  const found = waiting.some((id) => now!.checked.includes(id));
  useEffect(() => {
    if (!key) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let gone = false;
    const say = () => !gone && setKnown((k) => k && { ...k, said: [...new Set([...k.said, ...key.split(",")])] });
    const stuck = setTimeout(say, STUCK_MS);
    if (found) void everything();
    void record()
      .catch(() => undefined)
      .then(() => {
        clearTimeout(stuck);
        if (!gone) timer = setTimeout(say, calm ? 0 : WORD_MS);
      });
    return () => {
      gone = true;
      clearTimeout(stuck);
      clearTimeout(timer);
    };
    // Once for each that lands: the reads it asks for are the ones at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  // The same list until one of them moves: every page drawn reads it.
  return useMemo(() => (fixes && now ? saidOf(fixes, now) : NONE), [fixes, now]);
}

/** heldOrder, over a page that stays open. */
export function useHeldOrder(now: string[]): string[] {
  const [order, setOrder] = useState(now);
  const held = heldOrder(order, now);
  if (held.join("|") !== order.join("|")) setOrder(held);
  return held;
}

const PLAYED = "gys-episode-played";
/** Whether this episode arrives: it's your last one, whole or with its early results, and you've not opened it so on this device. `off`: a look
 *  that isn't yours to spend it on (the desk's, one that opens on a sheet or under the Tune in), or a page drawn beside another, which slides in
 *  as it is (`landed`: it has, so it's news no more). A phone that can't keep it is simply still. */
export function useArrival(o: { seasonId: string; ep: number; mark: number; early: boolean; off: boolean }): { play: boolean; fade: boolean; landed: () => void } {
  const me = useMe();
  const key = `${PLAYED}:${me.id}:${o.seasonId}`;
  const at = `${o.ep}${o.early ? "e" : ""}`;
  // Decided as the page first paints, so nothing paints one way and then the other.
  const [news] = useState(() => {
    if (o.off || o.ep !== o.mark) return false;
    try {
      return localStorage.getItem(key) !== at;
    } catch {
      return false;
    }
  });
  const [still] = useState(() => !motionLoaded());
  const [reduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const mine = o.ep === o.mark;
  const landed = useCallback(() => {
    if (!mine) return;
    try {
      localStorage.setItem(key, at);
    } catch {
      /* storage blocked: it was still anyway */
    }
  }, [mine, key, at]);
  useEffect(() => {
    if (news) landed();
  }, [news, landed]);
  return { play: news && !still && !reduced, fade: news && !still && reduced, landed };
}
