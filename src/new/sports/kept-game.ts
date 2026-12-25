"use client";

import type { EspnSummary } from "@/lib/sports/sport";

// The last answer this phone had of the game it's watching along with, kept on the phone (BACKLOG 955): the app closed in the middle by the phone and opened
// again draws the game from it at once, before anything's asked for, and this visit's first answer takes its place. ESPN's own words for the whole game, as the
// live view always holds them, and held from you by the same clock: at a clock of your own it says what you'd got to and no more, and with no clock on the game
// it isn't read at all (live-game.ts). One game at a time, the last. In the phone's own cache, whose size a game's half a megabyte is nothing to.

const CACHE = "gys-kept-game";
const at = (league: string, event: string) => `/kept/${encodeURIComponent(league)}/${encodeURIComponent(event)}`;

export async function readGame(league: string, event: string): Promise<{ summary: EspnSummary; at: number } | null> {
  try {
    const r = await (await caches.open(CACHE)).match(at(league, event));
    const when = Number(r?.headers.get("x-kept-at"));
    return r && when ? { summary: (await r.json()) as EspnSummary, at: when } : null;
  } catch {
    // No cache here (a private window, an address that isn't secure): it's asked for, as it always was.
    return null;
  }
}

export async function keepGame(league: string, event: string, summary: EspnSummary, when: number): Promise<void> {
  try {
    const c = await caches.open(CACHE);
    const here = at(league, event);
    await c.put(here, new Response(JSON.stringify(summary), { headers: { "content-type": "application/json", "x-kept-at": String(when) } }));
    for (const k of await c.keys()) if (new URL(k.url).pathname !== here) await c.delete(k);
  } catch {
    // Full or off.
  }
}
