"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { clockAt, runtimeText, seenSince, type Clock } from "@/lib/game/watch-along";
import { lobbyPaths } from "@/lib/lobbies";
import { RESUME_REOPENED_KEY } from "@/lib/resume-page";
import { REDDIT_DELAY } from "@/lib/sports/reddit-delay";
import { intoFor } from "@/lib/talk";
import { useHome, warmTalk } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { ReturnBar } from "../ui/return-bar";
import { ShowArt } from "../ui/show-bar";

// The way back into a watch along you started (the user, 2026-12-02: "If I started the watch along I need a quick return button in
// the app"). While one's going, its clock running or paused, and you've stepped out of it into the app, a bar sits just above the
// tab bar on every screen (the music apps' mini-player): the show's art, Watching along with the episode and its clock moving on,
// and a line along its top that fills as the episode goes. A tap goes back in, where the clock is as if you'd never left
// (watch-along.tsx restores it); X lets it go (the episode's spot stays for its own Start). One at a time: the last one started.
// Kept on this phone (localStorage), like the spot itself. One of an episode you've since said you've seen is over, whichever phone said it
// (the user, 2026-12-22: started from Tonight's big button, left, the show then set to Ep 7, and "Watching along · Ep 5" stayed, its clock
// running): the bar goes by itself, and comes back with an Undo. One put on again, having seen it, stays.

/** The watch along that's going, as its layer last wrote it. */
export type WatchingNow = {
  seasonId: string;
  episode: number;
  planId: string | null;
  /** Its clock: running (`since` set) carries on through the time away. */
  clock: Clock;
  ad: boolean;
  runtimeMs: number;
  /** "Ep 6": epName's tag. */
  tag: string;
  show: { name: string; artUrl: string | null };
  /** When it was written (a paused one long left is let go). */
  savedAt: number;
  /** Come to from a lobby: the way back in is by it too (../lobbies/watching.tsx). */
  lobby?: { id: string; only: boolean };
  /** You'd seen the episode already when it began: put on again. (One written before this was kept doesn't say.) */
  again?: boolean;
};

const KEY = "gys-watching";
const EVENT = "gys-watching";
/** A paused watch along left this long isn't offered any more. */
const PAUSED_FOR_MS = 12 * 3_600_000;

let cache: { raw: string | null; v: WatchingNow | null } = { raw: null, v: null };

function read(): WatchingNow | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return null;
  }
  if (raw === cache.raw) return cache.v;
  let v: WatchingNow | null = null;
  try {
    const x = JSON.parse(raw ?? "null");
    if (x && typeof x.seasonId === "string" && Number.isFinite(x.episode) && x.clock && Number.isFinite(x.clock.at)) v = x;
  } catch {
    v = null;
  }
  cache = { raw, v };
  return v;
}

/** Written by the watch along while it's going; null when it ends or is let go. */
export function writeWatching(v: WatchingNow | null) {
  try {
    if (v) localStorage.setItem(KEY, JSON.stringify(v));
    else localStorage.removeItem(KEY);
  } catch {
    /* private browsing: no bar */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Lets this episode's go, if it's the one that's going (its End). */
export function endWatching(seasonId: string, episode: number) {
  const v = read();
  if (v && v.seasonId === seasonId && v.episode === episode) writeWatching(null);
}

// The bar's tap carries straight on (no Start); opened any other way, the Start asks. Set as it navigates, read by the watch along
// as it opens (its first state) and let go once it's open.
let carry: string | null = null;
const carryKey = (seasonId: string, episode: number) => `${seasonId}:${episode}`;
/** Whether the app has just been opened again on this episode's (lib/resume-page.ts): the phone closed it, nobody left it. */
let launched = false;
export function reopened(seasonId: string, episode: number): boolean {
  if (launched) return false;
  try {
    const [page, query] = (sessionStorage.getItem(RESUME_REOPENED_KEY) ?? "").split("?");
    const q = new URLSearchParams(query);
    const v = read();
    return page === paths.show(seasonId, "tonight") && q.get("page") === "watch" && Number(q.get("ep")) === episode && v?.seasonId === seasonId && v.episode === episode && !stale(v, Date.now());
  } catch {
    return false;
  }
}
/** Whether this episode's watch along is opening from the bar, or with the app itself, opened again on it. */
export const carryingOn = (seasonId: string, episode: number) => carry === carryKey(seasonId, episode) || reopened(seasonId, episode);
/** It's open: the next opening asks again. */
export const carriedOn = () => {
  carry = null;
  launched = true;
};

function subscribe(on: () => void) {
  window.addEventListener(EVENT, on);
  window.addEventListener("storage", on);
  return () => {
    window.removeEventListener(EVENT, on);
    window.removeEventListener("storage", on);
  };
}

/** Over or long left: nothing to go back to. */
const stale = (v: WatchingNow, now: number) => (v.clock.since !== null ? clockAt(v.clock, now) >= v.runtimeMs : now - v.savedAt > PAUSED_FOR_MS);

/** Back in, straight on from where it is (no Start). */
const goBackIn = (v: WatchingNow, push: (href: string) => void) => {
  carry = carryKey(v.seasonId, v.episode);
  push(v.lobby ? lobbyPaths.watch(v.seasonId, v.episode, v.lobby.id, { go: true, only: v.lobby.only }) : paths.watch(v.seasonId, v.episode, v.planId));
};

/** A way back into it is on the screen: what's been said up to where they are is asked for now, so it's there as they go in (1199). */
function useWarmTalk(v: WatchingNow | null) {
  const client = useQueryClient();
  const key = v && `${v.seasonId}:${v.episode}`;
  const now = useRef(v);
  useEffect(() => {
    now.current = v;
  });
  useEffect(() => {
    const at = key ? now.current : null;
    if (at) warmTalk(client, { season: at.seasonId, n: at.episode }, { into: intoFor(clockAt(at.clock, Date.now()), REDDIT_DELAY) });
  }, [client, key]);
}

/** Whether this episode's watch along is going, and `word`, where they are in it: "23:10", its clock moving on, or "Paused at 23:10" (the user, 1147: its button says Rejoin and
 *  is the yellow one, on the show's pages and on Home alike). Null when there's none, when it's run past its end, or when they've said since that they've seen it, as the bar has it. */
export function useGoing(seasonId: string, episode: number | null): { word: string; rejoin: () => void } | null {
  const v = useSyncExternalStore(subscribe, read, () => null);
  const nav = useNav();
  const home = useHome();
  const mine = !!v && v.seasonId === seasonId && v.episode === episode && !seenSince(v, home.data?.shows.find((s) => s.seasonId === seasonId)) ? v : null;
  const [now, setNow] = useState(() => Date.now());
  useWarmTalk(mine && !stale(mine, now) ? mine : null);
  useEffect(() => {
    if (!mine) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one that's only just begun: the clock here is from before it
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [mine]);
  if (!mine || stale(mine, now)) return null;
  const at = runtimeText(clockAt(mine.clock, now));
  return { word: mine.clock.since === null || mine.ad ? `Paused at ${at}` : at, rejoin: () => goBackIn(mine, nav.push) };
}

// Tonight's own big button is Rejoin while one's going: the bar under it would be the same thing said twice, over the top of it and of I've seen it, so it isn't there.
let rejoins = 0;
const rejoinHere = () => rejoins > 0;
export function useRejoinHere(on: boolean) {
  useEffect(() => {
    if (!on) return;
    rejoins++;
    window.dispatchEvent(new Event(EVENT));
    return () => {
      rejoins--;
      window.dispatchEvent(new Event(EVENT));
    };
  }, [on]);
}
/** How long Tonight has to put its button up as it opens, before the bar's there after all. */
const TONIGHT_MS = 4000;

/** The bar, mounted once in the new design's frame (shell.tsx). */
export function WatchReturn() {
  const v = useSyncExternalStore(subscribe, read, () => null);
  const params = useSearchParams();
  // Inside the watch along (or a sport's live view, the same page) there's nothing to return to.
  // (Nor over a lobby, whose own buttons are where this would lie; the one it's of has the way back in as its yellow one.)
  const path = usePathname();
  const inside = params.get("page") === "watch" || /^\/lobbies\/(?!game\/|show\/[^/]+$)/.test(path);
  const here = useSyncExternalStore(subscribe, rejoinHere, () => false);
  // (Put on again, having seen it, it isn't what Tonight's button is about.)
  const tonight = !!v && !v.again && path === paths.show(v.seasonId, "tonight");
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!tonight || inside) return;
    const t = setTimeout(() => setWaited(true), TONIGHT_MS);
    return () => {
      clearTimeout(t);
      setWaited(false);
    };
  }, [tonight, inside]);
  return v && !inside && !here && (!tonight || waited) ? <Bar key={`${v.seasonId}:${v.episode}`} v={v} /> : null;
}

function Bar({ v }: { v: WatchingNow }) {
  const nav = useNav();
  const [now, setNow] = useState(() => Date.now());
  const running = v.clock.since !== null && !v.ad;
  const home = useHome();
  const over = seenSince(v, home.data?.shows.find((s) => s.seasonId === v.seasonId));
  useWarmTalk(over || stale(v, now) ? null : v);
  // The clock moves on each second while it runs.
  useEffect(() => {
    if (over) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [over]);
  // Over (its clock ran past the episode's end) or long left: let it go.
  useEffect(() => {
    if (stale(v, now)) writeWatching(null);
  }, [v, now]);
  if (over || stale(v, now)) return null;
  const at = clockAt(v.clock, now);
  const state = v.ad ? "Ad break" : running ? null : "Paused";
  return (
    <ReturnBar
      data="watch-return"
      attrs={{ "data-watch-return": v.episode, "data-watch-return-state": state ? state.toLowerCase().replace(" ", "-") : "running" }}
      // How far into the episode, in the chyron's line (the "now" colour, as a line).
      share={Math.min(1, at / Math.max(1, v.runtimeMs))}
      mark={<ShowArt seasonId={v.seasonId} artUrl={v.show.artUrl} name={v.show.name} bare className="size-10 flex-none rounded-[3px]" />}
      title={
        <>
          {running ? <i aria-hidden className="size-[7px] flex-none animate-pulse rounded-full bg-live" /> : null}
          {state ? `Watching along, ${state.toLowerCase()}` : "Watching along"}
        </>
      }
      line={v.show.name}
      at={
        <>
          {` · ${v.tag} · `}
          <span className="type-num tabular-nums text-foreground">{runtimeText(at)}</span>
        </>
      }
      label={`Back to the watch along: ${v.show.name}, ${v.tag}, ${state ? `${state.toLowerCase()} at` : "at"} ${runtimeText(at)}`}
      onOpen={() => goBackIn(v, nav.push)}
      drop="Hide this"
      onDrop={() => writeWatching(null)}
    />
  );
}
