"use client";

import { useEffect, useLayoutEffect, type ReactNode } from "react";
import { dehydrate, hydrate, useQueryClient, type Query } from "@tanstack/react-query";

// Home's reads kept on this phone between visits (the hub's speed pass, 2026-12-13; the user: "a long loading time and unloaded
// sections"). Opening the app read a dozen things before Home showed anything (ui/loaded.tsx holds the page until they're in, up
// to 4 s), each a function that may have to start cold. Now the last answers are put back before the first paint, so Home shows
// at once as it was, and every read asks again behind it (their staleTime has long passed), the page updating in place.
//
// Only Home's reads (KEPT), only this account's (`who`: you, or whoever a site admin is viewing as), at most three days old;
// signing out forgets them (lib/auth-client.ts). What's kept is what this phone already showed you: nothing new, no spoiler.

const STORE = "gys.kept-reads";
const VERSION = 1;
const MAX_AGE_MS = 3 * 86_400_000;
const MAX_CHARS = 2_000_000;
const KEPT = new Set([
  "home",
  "couch-hub",
  "on-now",
  "couch-teams",
  "your-teams",
  "my-sports-games",
  "sports-held",
  "sports-recordings",
  "sports-results",
  "sports-week",
  "sports-schedule",
  "league-now",
  "league-art",
  "listings-week",
  "profile",
  "team-pictures",
]);
const keep = (q: Query) => q.queryKey[0] === "new-design" && KEPT.has(String(q.queryKey[1])) && q.state.status === "success";

/** Forget what this phone kept (signing out). */
export function forgetKeptReads() {
  try {
    localStorage.removeItem(STORE);
  } catch {
    // storage off: nothing kept
  }
}

export function KeptReads({ who, children }: { who: string; children: ReactNode }) {
  const qc = useQueryClient();
  // Put back before the first paint (a layout effect, so the server's render and the first client one agree).
  useLayoutEffect(() => {
    try {
      const raw = localStorage.getItem(STORE);
      if (!raw) return;
      const kept = JSON.parse(raw) as { v: number; who: string; at: number; state: Parameters<typeof hydrate>[1] };
      if (kept.v !== VERSION || kept.who !== who || Date.now() - kept.at > MAX_AGE_MS) return forgetKeptReads();
      hydrate(qc, kept.state);
    } catch {
      forgetKeptReads();
    }
  }, [qc, who]);
  // Kept again a moment after one of them comes in, and when the app goes to the background.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const save = () => {
      timer = null;
      try {
        const raw = JSON.stringify({ v: VERSION, who, at: Date.now(), state: dehydrate(qc, { shouldDehydrateQuery: keep }) });
        if (raw.length <= MAX_CHARS) localStorage.setItem(STORE, raw);
      } catch {
        // full or off: the next visit reads as before
      }
    };
    const off = qc.getQueryCache().subscribe((e) => {
      if (e.type === "updated" && e.action.type === "success" && keep(e.query) && !timer) timer = setTimeout(save, 1500);
    });
    const hidden = () => document.visibilityState === "hidden" && save();
    document.addEventListener("visibilitychange", hidden);
    return () => {
      off();
      document.removeEventListener("visibilitychange", hidden);
      if (timer) clearTimeout(timer);
    };
  }, [qc, who]);
  return <>{children}</>;
}
