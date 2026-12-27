"use client";

import { useEffect, useSyncExternalStore } from "react";
import { hearWord, lastWord } from "../just-me";

// Where you left a game's watch along (BACKLOG 306, docs/design-round/watch-along-late-journey.md): written by the live view as you
// leave it (the page hidden or closed, and every 15 s while it's up), read by its Welcome back (back 15 minutes or more later with the
// clock running) and by every card and sheet, which say "You're at Q2 0:00" instead of the score while you're behind on your own
// clock. Kept on this phone 3 days, and with your account (slice 2: /api/sports/places, sports/places.ts): sent when what it says
// changes and as the page hides; your account's places come in as the app opens, so a tablet knows where your phone left off.

export type Left = {
  /** When you left (or were last seen with it up), wall time. */
  wall: number;
  /** Your moment then (the last play you'd seen, live), or null before the game reached you. */
  moment: number | null;
  /** That moment as the game says it ("Q2 0:00", "Halftime"). */
  words: string | null;
  /** Live, or your own clock. */
  mode: "live" | "synced";
  /** Your clock was running (live always is). */
  running: boolean;
  /** How far live had told you of it before you put your clock behind (the game's own time): what had begun by then stays closed to you
   *  (server/sports/places.ts seenTo). */
  seen?: number;
  /** They closed it, by their own hand (`leaveGame`): their place is kept, and nobody's told they're on it. */
  out?: true;
};

const PREFIX = "gys-sport-left:";
const KEEP_MS = 3 * 86_400_000;
const EMPTY: Record<string, Left> = {};
const listeners = new Set<() => void>();
let cache: Record<string, Left> | null = null;

function all(): Record<string, Left> {
  if (typeof window === "undefined") return EMPTY;
  if (cache) return cache;
  const out: Record<string, Left> = {};
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIX)) keys.push(k);
    }
    for (const k of keys) {
      const v = JSON.parse(localStorage.getItem(k) ?? "null") as Left | null;
      if (v && typeof v.wall === "number" && Date.now() - v.wall < KEEP_MS) out[k.slice(PREFIX.length)] = v;
      else localStorage.removeItem(k);
    }
  } catch {
    /* storage off: nothing kept, nothing held for a place */
  }
  return (cache = out);
}

/** Where you left this game, if it's kept. */
export const readLeft = (event: string): Left | null => all()[event] ?? null;

/** Your clock on a game, as the live view keeps it (live-view.tsx clockKey: the same key). */
const clockKey = (league: string, event: string) => `gys-sport-clock:${league}:${event}`;

// A season's page, Home's row and the Games sheet count a game to your moment on it, and the server works that out from the place it
// was sent (lane 6 part 64: places.ts momentsIn). So what this phone had read is no good once you go behind live, or stop being:
// told once the place is in (show-ask.tsx reads them again).
let moved: ((behind: boolean) => void) | null = null;
export const setPlaceMoved = (f: ((behind: boolean) => void) | null) => void (moved = f);

// Watching a game live here is seeing it (scores.tsx noteSeen), so its score shows wherever it's listed; gone behind on it, what's happened since
// isn't yours yet: told at once (the live test of 12-22: at Q1 4:03 on Alex's clock, the cards still said 27–29 in the 2nd).
let behind: ((event: string) => void) | null = null;
export const onBehind = (f: (event: string) => void) => void (behind = f);

/** Places that didn't get through: each is sent again as it's next written (every 15 s while you watch), and before an answer given behind live,
 *  which counts as one by the clock your account has (server/sports/midgame.ts). */
const unsent = new Map<string, { league: string; /** When it was sent; 0 once it's known not to have got there. */ at: number }>();
/** One that's been out this long is as good as lost. */
const HUNG_MS = 10_000;
/** Said before an answer given on a clock of your own, when your account hasn't heard of that clock. */
export function placeFirst(event: string): { url: string; body: Record<string, unknown> }[] {
  const [league, v] = [unsent.get(event)?.league, readLeft(event)];
  return league && v ? [{ url: "/api/sports/places", body: { game: event, league, place: asSent(event, v), clock: clockOn(league, event) } }] : [];
}
/** As it goes to your account: with the last word on the couch's switch there, if it was ever turned. While that's off, nobody's told of it (server/sports/watching.ts). */
const asSent = (event: string, v: Left | null) => ((just) => v && { ...v, ...(just ? { just } : {}), ...(closed.has(event) ? { out: true } : {}) })(lastWord(event));
/** The games closed by their own hand on this visit, till they're opened again: the last place sent for one says so, and your couch's pages stop having you on it (they had you there for
 *  twenty minutes more, server/sports/watching.ts). */
const closed = new Set<string>();
export const leaveGame = (event: string) => void closed.add(event);
export const comeIn = (event: string) => void closed.delete(event);
/** Whether your account hasn't heard where you are: said, and it didn't get through, or nothing's come back for a while. */
export const placeWaits = (event: string): boolean => Date.now() - (unsent.get(event)?.at ?? Infinity) > 3_000;
const clockOn = (league: string, event: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(clockKey(league, event)) ?? "null");
  } catch {
    return null; // storage off
  }
};

/** Send a place to your account (kept on this phone either way). `turned`: it says whether you're behind live anew. `gone`:
 *  you've just put your clock behind, so a score you'd asked for waits again on every phone of yours; from watching it live till now, or
 *  not. Your account answers how far live had told you (`seen`). */
function send(event: string, league: string, v: Left | null, turned: boolean, gone: "live" | "back" | null) {
  const clock = clockOn(league, event);
  const out = { league, at: Date.now() };
  unsent.set(event, out);
  void fetch("/api/sports/places", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ game: event, league, place: asSent(event, v), clock, ...(gone ? { behind: gone } : {}) }),
    keepalive: true,
  })
    .then(async (r) => {
      if ((r.ok || (r.status >= 400 && r.status < 500)) && unsent.get(event) === out) unsent.delete(event);
      const said = r.ok ? ((await r.json()) as { seen?: number | null; just?: number }) : null;
      // Another screen of yours has turned the couch's switch since: it's turned here too.
      if (said?.just) hearWord(event, said.just);
      const seen = gone ? said?.seen : null;
      const here = all()[event];
      if (seen && here?.mode === "synced" && seen > (here.seen ?? 0)) keep(event, { ...here, seen });
      if (turned) moved?.(v?.mode === "synced");
    })
    .catch(() => void (out.at = 0));
}

/** A place on this phone, its screens told. */
function keep(event: string, v: Left | null) {
  store(event, v);
  const next = { ...all() };
  if (v) next[event] = v;
  else delete next[event];
  cache = next;
  listeners.forEach((l) => l());
}
function store(event: string, v: Left | null) {
  try {
    if (v) localStorage.setItem(PREFIX + event, JSON.stringify(v));
    else localStorage.removeItem(PREFIX + event);
  } catch {
    /* storage off */
  }
}

/**
 * Keep (or with null, forget) where you left a game. Screens hear of it only when what they'd say changes (not each 15 s). With
 * `league`, your account hears of it too: when what it says changes, and always with `flush` (the page hiding). Going behind holds its
 * score again, whatever you'd asked for before; not going back to a moment of a game you've seen to its end (`again`).
 */
export function writeLeft(event: string, place: Left | null, sync?: { league: string; flush?: boolean; again?: boolean }) {
  const was = all()[event] ?? null;
  const gone = was?.mode !== "synced" && place?.mode === "synced";
  // Live had told you it up to the last play you were shown; all of it, seen to its end.
  const seen = !gone ? was?.seen : sync?.again ? Date.now() : was?.mode === "live" && was.moment != null ? was.moment : was?.seen;
  if (gone && !sync?.again) behind?.(event);
  // Two in the same moment (where you were live, then where you are) are told apart by the server by when each was (places.ts setPlace).
  const wall = place && was && place.wall <= was.wall && was.wall - place.wall < 1000 ? was.wall + 1 : place?.wall;
  const v = place && { ...place, wall: wall!, ...(seen ? { seen } : {}) };
  const said = (x: Left | null) => (x ? `${x.mode}|${x.words}|${x.running}` : "");
  if (sync && (sync.flush || said(was) !== said(v) || Date.now() - (unsent.get(event)?.at ?? Infinity) > HUNG_MS) && (v || was)) send(event, sync.league, v, (was?.mode === "synced") !== (v?.mode === "synced"), !gone || sync.again ? null : was?.mode === "live" && Date.now() - was.wall < 60_000 ? "live" : "back");
  if (said(was) === said(v)) {
    // Only the time moved: the same snapshot, updated in place (no screen redraws for it).
    store(event, v);
    if (v) all()[event] = v;
    return;
  }
  keep(event, v);
}

/** The couch's switch has just been turned on this game: your account hears now, not when your place next moves. (Said as of now, so one on its way
 *  since before it, and landing after, doesn't count: places.ts setPlace.) */
export function sayPlace(event: string, league: string) {
  const was = readLeft(event);
  if (!was) return;
  const v = { ...was, wall: Math.max(Date.now(), was.wall + 1) };
  store(event, v);
  all()[event] = v;
  send(event, league, v, false, null);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Every place kept on this phone, by game. */
export function useLeftPlaces(): Record<string, Left> {
  return useSyncExternalStore(subscribe, all, () => EMPTY);
}

let synced = 0;
/**
 * Your account's places, into this phone's (as the app opens, and as it's brought back up): a place newer than this phone's comes in with
 * its clock, so the cards, the sheet and the live view know it (another device's "You're at the half"). Signed out, nothing.
 */
export function usePlacesSync() {
  useEffect(() => {
    bringPlaces();
    const back = () => document.visibilityState === "visible" && bringPlaces();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
}
function bringPlaces() {
  if (Date.now() - synced < 60_000) return;
  const again = synced > 0;
  synced = Date.now();
  // Nothing of yours is a sport (the last home's `sports`, kept on this phone: data.ts sportsHint): no places to bring in.
  try {
    if (localStorage.getItem("gys.sports") === "0") return;
  } catch {
    /* storage off: asked */
  }
  void fetch("/api/sports/places")
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { places?: { game: string; league: string; place: Left & { just?: number }; clock: unknown }[] } | null) => {
      let changed = false;
      let gone = false;
      for (const p of d?.places ?? []) {
        // (Just you on it there is just you here, and the couch back on there is on here, whichever of them has the newer place.)
        const { just, ...place } = p.place;
        delete place.out;
        if (just) hearWord(p.game, just);
        const mine = all()[p.game];
        if (mine && mine.wall >= place.wall) continue;
        try {
          localStorage.setItem(PREFIX + p.game, JSON.stringify(place));
          if (p.clock) localStorage.setItem(clockKey(p.league, p.game), JSON.stringify(p.clock));
        } catch {
          /* storage off */
        }
        // Gone behind on another phone: a score this one had shown live waits here too.
        if (mine?.mode !== "synced" && p.place.mode === "synced") {
          behind?.(p.game);
          gone = true;
        }
        changed = true;
      }
      if (changed) {
        cache = null;
        listeners.forEach((l) => l());
      }
      // Left open while they went behind on the other: what it had read was live's.
      if (gone && again) moved?.(true);
    })
    .catch(() => {});
}
