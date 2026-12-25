"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { GameClock } from "@/lib/sports/clock";
import { sportOf } from "@/lib/sports";
import { LiveGame } from "@/lib/sports/live";
import { TeamSport } from "@/lib/sports/sport";
import { espn } from "@/lib/sports/direct";
import { useTeamSchedule } from "../data";
import type { Side } from "./live-strip";

// A game being played, as the phone follows it: for the live view (live-view.tsx) and for every page with a line of it. Its own file, since the live
// view isn't sent with every page (live-open.tsx).

/** The game on the phone: ESPN's summary through our proxy (live-proxy.ts), asked every 15 s while the screen's visible; from ESPN
 *  itself while it refuses the server (direct.ts). */
export function useLiveGame(league: string, event: string): LiveGame | null {
  // A small store over the poller: each answer moves its version, and the view draws again.
  const [hub] = useState(() => {
    const listeners = new Set<() => void>();
    let version = 0;
    const sport = sportOf(league);
    const game =
      sport instanceof TeamSport
        ? new LiveGame({ sport, league, event, fetch: espn.live, visible: () => document.visibilityState === "visible", onChange: () => (version++, listeners.forEach((l) => l())) })
        : null;
    return {
      game,
      subscribe: (l: () => void) => (listeners.add(l), () => void listeners.delete(l)),
      version: () => version,
    };
  });
  useSyncExternalStore(hub.subscribe, hub.version, hub.version);
  const game = hub.game;
  useEffect(() => {
    if (!game) return;
    const seen = () => game.visibilityChanged();
    game.start();
    document.addEventListener("visibilitychange", seen);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      game.stop();
    };
  }, [game]);
  return game;
}

/** The sides as the top and the feed draw them: name, code and colour (the colours from its schedule: a summary has none). */
export function useSides(league: string, game: LiveGame | null): Side[] {
  const teams = game?.teams ?? [];
  const home = teams.find((t) => t.home) ?? teams[1] ?? null;
  const sched = useTeamSchedule(home ? league : null, home?.id ?? null).data;
  const colours = new Map<string, string | null>();
  if (sched) {
    colours.set(sched.team.id, sched.team.color ?? null);
    const g = sched.games.find((x) => x.id === game?.event);
    if (g?.opponent) colours.set(g.opponent.id, g.opponent.color ?? null);
  }
  // Away first, home second, as a guide reads "Broncos at Steelers".
  return [...teams]
    .sort((a, b) => Number(!!a.home) - Number(!!b.home))
    .map((t) => ({
      id: t.id,
      name: t.name,
      short: t.name.split(" ").slice(-1)[0] ?? t.name,
      abbr: t.abbreviation,
      color: colours.get(t.id) ?? null,
      home: !!t.home,
    }));
}

/** Someone's own clock on a game, kept on this phone for the game (a convenience: the start sheet asks again without it). */
export const clockKey = (league: string, event: string) => `gys-sport-clock:${league}:${event}`;
export function readClock(key: string): GameClock | null {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null") as GameClock | null;
    return v && (v.mode === "live" || v.mode === "synced") ? v : null;
  } catch {
    return null;
  }
}
export function writeClock(key: string, c: GameClock | null) {
  try {
    if (c) localStorage.setItem(key, JSON.stringify(c));
    else localStorage.removeItem(key);
  } catch {
    // A private window: the clock lasts the visit.
  }
}
