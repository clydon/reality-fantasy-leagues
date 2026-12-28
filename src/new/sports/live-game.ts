"use client";

import { facing } from "@/lib/team-look/colours";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { GameClock } from "@/lib/sports/clock";
import { sportOf } from "@/lib/sports";
import { LiveGame } from "@/lib/sports/live";
import { TeamSport } from "@/lib/sports/sport";
import { espn } from "@/lib/sports/direct";
import type { EspnSummary } from "@/lib/sports/sport";
import { useTeamSchedule } from "../data";
import { keepGame, readGame } from "./kept-game";
import type { Side } from "./live-strip";

// A game being played, as the phone follows it: for the live view (live-view.tsx) and for every page with a line of it. Its own file, since the live
// view isn't sent with every page (live-open.tsx).

/** A game kept longer ago than this is another night's. */
const KEPT_FOR_MS = 12 * 3_600_000;
/** How often the last answer is kept while it's watched (kept-game.ts), as well as when the app's put away. */
const KEEP_MS = 60_000;

/** The game on the phone: ESPN's summary through our proxy (live-proxy.ts), asked every 15 s while the screen's visible; from ESPN
 *  itself while it refuses the server (direct.ts). `keeps`: the watch along's, which the app may be closed in the middle of and opened
 *  again on: its last answer's kept on the phone, and drawn till this visit's first, where there's a clock on the game (else it could
 *  be a score that's held). */
export function useLiveGame(league: string, event: string, keeps = false): LiveGame | null {
  // A small store over the poller: each answer moves its version, and the view draws again.
  const [hub] = useState(() => {
    const listeners = new Set<() => void>();
    let version = 0;
    const sport = sportOf(league);
    const last: { answer: EspnSummary | null; at: number; kept: number } = { answer: null, at: 0, kept: 0 };
    const game =
      sport instanceof TeamSport
        ? new LiveGame({ sport, league, event, fetch: espn.live, visible: () => document.visibilityState === "visible", onChange: () => (version++, listeners.forEach((l) => l())), onAnswer: (answer) => Object.assign(last, { answer, at: Date.now() }) })
        : null;
    return {
      game,
      last,
      subscribe: (l: () => void) => (listeners.add(l), () => void listeners.delete(l)),
      version: () => version,
    };
  });
  useSyncExternalStore(hub.subscribe, hub.version, hub.version);
  const { game, last } = hub;
  useEffect(() => {
    if (!game || !keeps) return;
    if (readClock(clockKey(league, event))) void readGame(league, event).then((k) => k && Date.now() - k.at < KEPT_FOR_MS && game.seed(k.summary, k.at));
    const keep = () => {
      if (!last.answer || last.kept === last.at) return;
      last.kept = last.at;
      void keepGame(league, event, last.answer, last.at);
    };
    const away = () => document.visibilityState === "hidden" && keep();
    const t = setInterval(keep, KEEP_MS);
    const soon = setTimeout(keep, 5_000);
    document.addEventListener("visibilitychange", away);
    return () => {
      clearInterval(t);
      clearTimeout(soon);
      document.removeEventListener("visibilitychange", away);
    };
  }, [game, last, keeps, league, event]);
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
  const colours = new Map<string, { color?: string | null; alt?: string | null }>();
  if (sched) {
    colours.set(sched.team.id, sched.team);
    const g = sched.games.find((x) => x.id === game?.event);
    if (g?.opponent) colours.set(g.opponent.id, g.opponent);
  }
  // Away first, home second, as a guide reads "Broncos at Steelers", in the colours they face each other in.
  const sides = [...teams]
    .sort((a, b) => Number(!!a.home) - Number(!!b.home))
    .map((t) => ({
      id: t.id,
      name: t.name,
      short: t.name.split(" ").slice(-1)[0] ?? t.name,
      abbr: t.abbreviation,
      color: colours.get(t.id)?.color ?? null,
      alt: colours.get(t.id)?.alt ?? null,
      home: !!t.home,
    }));
  return sides.length === 2 ? facing(sides[0], sides[1]) : sides;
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
