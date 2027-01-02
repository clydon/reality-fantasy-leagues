"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ONCE, type LobbyFace, type LobbyPage } from "@/lib/lobbies";
import type { Cheered } from "@/lib/game/lobby-cheers";
import type { LobbyRead } from "@/lib/server/show-lobbies";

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

/** Who this phone is, on everything asked here: in a header and never an address, since addresses are written down on their way and whoever has it could be them (docs/PLAN-lobbies.md). */
const mine = () => ({ "x-gys-once": once() });
async function ask<T>(url: string): Promise<T> {
  const r = await fetch(url, { headers: mine() });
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
    queryFn: () => ask<LobbyPage>(`${AT}?season=${seasonId}&episode=${episode}`),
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
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...mine() }, body: JSON.stringify(body) });
  const is = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(is.error ?? "That didn’t go through. Try again"), { why: is.why, field: is.field, may: is.may }) as No;
  return is as T;
}
/** A seat: who they are if they're signed in, else by the name they've been dealt, on this phone. Tapped twice it's the one seat. */
export const join = (season: string, episode: number, kind: string, anyway = false) => send<{ go: string; lobby: string }>(`${AT}/join`, { season, episode, kind, ...(anyway ? { anyway } : {}) });
/** A private one made (`season`, `episode`, `kind`), or come into by its `letters`. */
export const intoOwn = (ask: Record<string, unknown>) => send<{ go: string }>(`${AT}/private`, ask);
/** Who this phone would be in a private one, till they give a name. */
export function useYou(letters: string, me: string | null): LobbyFace | null {
  const q = useQuery({ queryKey: ["lobbies", "you", letters, me], queryFn: () => ask<{ you: LobbyFace | null }>(`${AT}/private?letters=${letters}`), enabled: !!me, staleTime: Infinity, retry: 1 });
  return q.data?.you ?? null;
}

// ---------- one you're in ----------

/** Everything about it, as the server has it: `first` came with the page. A private one's asked again now and then, since it's friends coming in that you're waiting for. */
export function useLobby(id: string, first?: LobbyRead) {
  return useQuery({ queryKey: ["lobbies", "one", id], queryFn: () => ask<LobbyRead>(`${AT}/${id}`), initialData: first, enabled: !!id, staleTime: EVERY, retry: 1, refetchInterval: (q) => (q.state.data?.private && !q.state.data.you.done ? EVERY : false) });
}
/** Something done in it: it answers the lobby as it now is, and that's what's on the page from then. */
export function useAct(id: string) {
  const qc = useQueryClient();
  return useCallback(
    async (body: { do: "pick" | "start" | "done" | "say" | "out" | "leave" } & Record<string, unknown>): Promise<LobbyRead> => {
      const is = await send<LobbyRead>(`${AT}/${id}`, body);
      if (is.id) qc.setQueryData(["lobbies", "one", id], is);
      return is;
    },
    [id, qc]
  );
}
/** In its watch along just now: said every half minute while it's open, and it answers how many are. */
export const hereIn = (id: string) => send<{ here: number }>(`${AT}/${id}`, { do: "here" });
/** It's over, for whoever was only watching: there's nothing to answer with. */
export const finished = (id: string) => send<unknown>(`${AT}/${id}`, { do: "done" });
/** One of Reddit's lines taken down: off this phone at once, whatever's decided for everybody else. */
export const takeDown = (season: string, episode: number, line: string) => send<{ everybody: boolean }>(`${AT}/lines`, { season, episode, line });
export const hiddenLines = (season: string, episode: number) => ask<{ hidden: string[] }>(`${AT}/lines?season=${season}&episode=${episode}`);
/** An emoji, at its moment of the airing (ms); and what was tapped between two of them: how many of each, and your own. */
export const sayCheer = (season: string, episode: number, at: number, emoji: string) => send<{ said: boolean }>(`${AT}/cheers`, { season, episode, at, emoji });
export const cheersIn = (season: string, episode: number, from: number, to: number) => ask<{ all: Cheered[]; mine: { at: number; emoji: string }[] }>(`${AT}/cheers?season=${season}&episode=${episode}&from=${from}&to=${to}`);
export const keepScore = (username: string, password: string) => send<{ username: string }>(`${AT}/keep`, { username, password });
