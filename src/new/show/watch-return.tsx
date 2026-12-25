"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronUp, X } from "lucide-react";
import { clockAt, runtimeText, seenSince, type Clock } from "@/lib/game/watch-along";
import { RESUME_REOPENED_KEY } from "@/lib/resume-page";
import { useHome } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { ShowArt } from "../ui/show-bar";
import { floorOf } from "../ui/toast";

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

/** The bar, mounted once in the new design's frame (shell.tsx). */
export function WatchReturn() {
  const v = useSyncExternalStore(subscribe, read, () => null);
  const params = useSearchParams();
  const pathname = usePathname();
  // Inside the watch along (or a sport's live view, the same page) there's nothing to return to.
  const inside = params.get("page") === "watch";
  return v && !inside ? <Bar key={`${v.seasonId}:${v.episode}`} v={v} pathname={pathname} /> : null;
}

function Bar({ v, pathname }: { v: WatchingNow; pathname: string }) {
  const nav = useNav();
  const ref = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => Date.now());
  const [floor, setFloor] = useState(0);
  const running = v.clock.since !== null && !v.ad;
  const home = useHome();
  const over = seenSince(v, home.data?.shows.find((s) => s.seasonId === v.seasonId));
  // The clock moves on each second while it runs, and the bar finds the top of whatever holds the bottom of this screen (a tab bar,
  // a page's own bar) as it changes.
  useEffect(() => {
    if (over) return;
    const look = () => {
      setNow(Date.now());
      setFloor(floorOf(ref.current));
    };
    const r = requestAnimationFrame(look);
    const t = setInterval(look, 1000);
    window.addEventListener("resize", look);
    return () => {
      cancelAnimationFrame(r);
      clearInterval(t);
      window.removeEventListener("resize", look);
    };
  }, [pathname, over]);
  // Over (its clock ran past the episode's end) or long left: let it go.
  useEffect(() => {
    if (stale(v, now)) writeWatching(null);
  }, [v, now]);
  if (over || stale(v, now)) return null;
  const at = clockAt(v.clock, now);
  const share = Math.min(1, at / Math.max(1, v.runtimeMs));
  const state = v.ad ? "Ad break" : running ? null : "Paused";
  return (
    <div
      ref={ref}
      data-watch-return={v.episode}
      data-watch-return-state={state ? state.toLowerCase().replace(" ", "-") : "running"}
      data-toast-floor
      className="nd-fixed-x fixed z-[29] px-4"
      style={{ bottom: floor ? `${floor + 8}px` : "calc(8px + env(safe-area-inset-bottom, 0px))" }}
    >
      <div className="relative flex h-14 items-center overflow-hidden rounded-[4px] bg-card shadow-[0_10px_26px_rgba(0,0,0,.42)] outline-1 -outline-offset-1 outline-border">
        {/* How far into the episode, in the chyron's line (the "now" colour, as a line). */}
        <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-border">
          <span className="block h-full bg-chyron-line" style={{ width: `${share * 100}%` }} />
        </span>
        <button
          type="button"
          data-watch-return-open
          onClick={() => {
            carry = carryKey(v.seasonId, v.episode);
            nav.push(paths.watch(v.seasonId, v.episode, v.planId));
          }}
          aria-label={`Back to the watch along: ${v.show.name}, ${v.tag}, ${state ? `${state.toLowerCase()} at` : "at"} ${runtimeText(at)}`}
          className="nd-press flex h-full min-w-0 flex-1 items-center gap-3 pl-2 pr-1 text-left"
        >
          <ShowArt seasonId={v.seasonId} artUrl={v.show.artUrl} name={v.show.name} bare className="size-10 flex-none rounded-[3px]" />
          <span className="min-w-0 flex-1">
            <b className="flex items-center gap-1.5 text-row leading-tight">
              {running ? <i aria-hidden className="size-[7px] flex-none animate-pulse rounded-full bg-live" /> : null}
              Watching along
            </b>
            <small className="mt-0.5 block truncate text-detail text-muted-foreground">
              {v.show.name} · {v.tag} · <span className="type-num tabular-nums text-foreground">{runtimeText(at)}</span>
              {state ? ` · ${state}` : ""}
            </small>
          </span>
          <ChevronUp className="size-5 flex-none text-muted-foreground" aria-hidden />
        </button>
        <button type="button" data-watch-return-drop aria-label="Hide this" onClick={() => writeWatching(null)} className="grid size-11 flex-none place-items-center text-muted-foreground">
          <X className="size-[18px]" aria-hidden />
        </button>
      </div>
    </div>
  );
}
