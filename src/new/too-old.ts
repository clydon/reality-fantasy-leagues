"use client";

// When what a live row has of a game is too old to be read as now (BACKLOG 1104): back after a while in another app, or no signal. The live game's own asking knows it by itself (lib/sports/live.ts
// isOld); Home's and a league page's rows ask through React Query, whose timer stops while the page is hidden, and whose ask from before the phone slept can hang long after it wakes, with nothing
// asked in its place. So: by when the last answer was asked for (not when it came: one from before the sleep can land as it wakes), a row says it's catching up, and it's asked for at once.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { OLD_MS } from "@/lib/sports/live";

/** An ask that's been out this long isn't coming: it's made again. */
const HANGS_MS = 10_000;

/** When each was last asked for. */
const asked = new Map<string, number>();

/** An answer with when it was asked for. */
export async function sinceAsked<T extends object>(key: string, ask: () => Promise<T>): Promise<T & { askedAt: number }> {
  const askedAt = Date.now();
  asked.set(key, askedAt);
  return { ...(await ask()), askedAt };
}

/** The phone's line, which can take a few seconds to come up as it wakes: a read that never reached the server is made again after 1, 2 and 3; one the server refused, once. */
export const quickly = { retry: (n: number, e: unknown) => n < ((e as { status?: number } | null)?.status ? 1 : 3), retryDelay: (n: number) => (n + 1) * 1000 };

/** `on`: there's a game on in it, asked for every `every`. `askedAt`: its last answer's. `again`: asks now, whatever's still out. */
export function useTooOld(key: string, o: { on: boolean; askedAt: number | null; every: number; again: () => unknown }): boolean {
  const { on, askedAt, every } = o;
  const again = useRef(o.again);
  useEffect(() => {
    again.current = o.again;
  });
  const [old, setOld] = useState<number | null>(null);
  // Before it's painted: a page come back to never shows the old clock first.
  useLayoutEffect(() => {
    if (!on || askedAt == null) return;
    const most = Math.max(OLD_MS, 2 * every);
    let timer = 0;
    const look = (first = false) => {
      window.clearTimeout(timer);
      const age = Date.now() - askedAt;
      if (age <= most) return void (timer = window.setTimeout(look, most - age + 50));
      setOld(askedAt);
      if (document.visibilityState !== "visible") return;
      if (!first && Date.now() - (asked.get(key) ?? 0) > HANGS_MS) again.current();
      timer = window.setTimeout(look, HANGS_MS + 500);
    };
    const back = () => document.visibilityState === "visible" && look();
    look(true);
    document.addEventListener("visibilitychange", back);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [on, askedAt, every, key]);
  return on && askedAt != null && old === askedAt;
}
