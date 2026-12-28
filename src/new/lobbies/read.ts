"use client";

import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { ONCE, type LobbyFace, type LobbyPage } from "@/lib/lobbies";

// What the lobbies' pages ask for (docs/PLAN-lobbies.md, "How it's built"). The page comes with its first answer in it (lib/server/lobby-pages.ts), so nothing's waited for; these keep it so.

const AT = "/api/lobbies";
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

/** An episode's lobbies. `first`: the answer the page came with, for the episode it opened on. */
export function useLobbies(seasonId: string, episode: number, first: LobbyPage) {
  const me = useOnce();
  return useQuery({
    queryKey: ["lobbies", seasonId, episode, me],
    queryFn: () => ask<LobbyPage>(`${AT}?season=${seasonId}&episode=${episode}${me ? `&once=${me}` : ""}`),
    enabled: !!me,
    // What's on the screen stays till the next is in: its own where it's this episode, else the last one's, with nothing said of how many (show.tsx).
    placeholderData: (was) => (first.episode.n === episode ? first : was),
    refetchInterval: EVERY,
    staleTime: EVERY,
    retry: 1,
  });
}

/** A no, in words that can be shown as they are, and why. */
export type No = Error & { why?: string; field?: string; may?: boolean };
async function send<T>(url: string, body: object): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, once: once() }) });
  const is = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(is.error ?? "That didn’t go through. Try again"), { why: is.why, field: is.field, may: is.may }) as No;
  return is as T;
}
/** A seat: who they are if they're signed in, else by the name they've been dealt, on this phone. Tapped twice it's the one seat. */
export const join = (season: string, episode: number, kind: string, anyway = false) => send<{ go: string }>(`${AT}/join`, { season, episode, kind, ...(anyway ? { anyway } : {}) });
/** A private one made (`season`, `episode`, `kind`), or come into by its `letters`. */
export const intoOwn = (ask: Record<string, unknown>) => send<{ go: string }>(`${AT}/private`, ask);
/** Who this phone would be in a private one, till they give a name. */
export function useYou(letters: string, me: string | null): LobbyFace | null {
  const q = useQuery({ queryKey: ["lobbies", "you", letters, me], queryFn: () => ask<{ you: LobbyFace | null }>(`${AT}/private?letters=${letters}&once=${me}`), enabled: !!me, staleTime: Infinity, retry: 1 });
  return q.data?.you ?? null;
}
