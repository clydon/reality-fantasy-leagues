"use client";

import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { ONCE, type LobbyPage } from "@/lib/lobbies";

// What the lobbies' pages ask for (docs/PLAN-lobbies.md, "How it's built"). The page comes with its first answer in it (lib/server/lobby-pages.ts), so nothing's waited for; these keep it so.

/** Where from. Made-up numbers until the lobbies themselves are here; then "/api/lobbies" (lib/server/lobby-pages.ts EXAMPLES says what else goes). */
const AT = "/api/lobbies/example";
const KEY = "gys.once";
let kept: string | null = null;
/** What this phone calls itself where nobody's signed in: made up once and kept, so whoever they're dealt today they are tomorrow. */
export function once(): string {
  if (kept) return kept;
  try {
    const had = localStorage.getItem(KEY);
    if (had && ONCE.test(had)) return (kept = had);
  } catch {
    // A private window: it's this visit's.
  }
  kept = [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, "0")).join("");
  try {
    localStorage.setItem(KEY, kept);
  } catch {
    // As above.
  }
  return kept;
}
const never = () => () => {};
/** The same, null while the server draws. */
export const useOnce = () => useSyncExternalStore(never, once, () => null);

async function ask<T>(url: string): Promise<T> {
  const r = await fetch(url);
  const is = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(is.error ?? `It didn’t answer (${r.status})`), { status: r.status, why: is.why });
  return is as T;
}
/** The server counts them again every ten seconds. */
const EVERY = 15_000;

/** The seats taken on made-up lobbies, on this page alone: nothing's sent, and a load forgets them. It goes with the examples: then a tile's `yours` is the server's. */
const sat = new Set<string>();
export const HERE = "here";
export const sitHere = (seasonId: string, episode: number, kind: string) => void sat.add(`${seasonId}:${episode}:${kind}`);
const withMine = (p: LobbyPage): LobbyPage => ({ ...p, lobbies: p.lobbies.map((t) => (sat.has(`${p.season.id}:${p.episode.n}:${t.kind}`) ? { ...t, yours: HERE } : t)) });

/** An episode's lobbies. `first`: the answer the page came with, for the episode it opened on. */
export function useLobbies(seasonId: string, episode: number, first: LobbyPage) {
  const me = useOnce();
  return useQuery({
    queryKey: ["lobbies", seasonId, episode, me],
    queryFn: () => ask<LobbyPage>(`${AT}?season=${seasonId}&episode=${episode}${me ? `&once=${me}` : ""}`),
    enabled: !!me,
    // What's on the screen stays till the next is in: its own where it's this episode, else the last one's, with nothing said of how many (show.tsx).
    placeholderData: (was) => (first.episode.n === episode ? first : was),
    select: withMine,
    refetchInterval: EVERY,
    staleTime: EVERY,
    retry: 1,
  });
}
