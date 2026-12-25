"use client";

import { useState } from "react";
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";

/** data.ts HOME_KEY. */
const HOME = ["new-design", "home"] as const;
let last = 0;
/** A couch's read refused while a page of its is open: they're off it since it opened (somebody left them with just their games: server/just-this-game.ts; or
 *  it's gone). Home's read again, and whatever's on the screen lets go of that couch, its chat too: now, not when they next open the app. Once half a minute at
 *  the most, and only for a couch Home still has them on. */
function letGo(client: QueryClient, e: unknown, key: readonly unknown[]) {
  const { status, message } = (e ?? {}) as { status?: number; message?: string };
  if (status !== 404 || message !== "Couch not found" || Date.now() - last < 30_000) return;
  if (!client.getQueryData<{ couches?: { id: string }[] }>(HOME)?.couches?.some((c) => key.includes(c.id))) return;
  last = Date.now();
  void client.invalidateQueries({ queryKey: HOME });
}

// One QueryClient per browser session, created in useState (not module scope) so a value isn't
// accidentally shared across requests during SSR -- the standard Next.js App Router pattern.
// Every screen's reads go through it (src/new/data.ts), and what a phone keeps of them between visits (src/new/kept-reads.tsx).
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => {
    const c: QueryClient = new QueryClient({ queryCache: new QueryCache({ onError: (e, q) => letGo(c, e, q.queryKey) }) });
    return c;
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
