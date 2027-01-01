"use client";

// Where somebody is in a ballot: one page of it at a time, in the address (`?b=`), so the phone's Back goes from one to the last and a link opens on any of them. Its sheets have Back of their own
// (ui/sheet-history.ts).
// `&for=<seat>`: this phone's in the hands of somebody typed in on it (pass.tsx), and every page of it is theirs till it's handed back.
// A game played with films has your-ballot as well (your films), and: deal   film.<key>   award.<award>
//   here (who's it for?)   handed   your-ballot   pick.<award>   youre-in   friend.<seat>   tell.<award>   winner.<award>   covered   end   awards   send
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";

const PARAM = "b", FOR = "for";
export interface Place { at: string; id?: string }
const nameOf = (p: Place) => (p.id ? `${p.at}.${p.id}` : p.at);
const placeOf = (v: string | null): Place | null => { if (!v) return null; const i = v.indexOf("."); return i < 0 ? { at: v } : { at: v.slice(0, i), id: v.slice(i + 1) }; };
const addressOf = (p: Place, seat?: string | null) => {
  const u = new URL(window.location.href);
  u.searchParams.set(PARAM, nameOf(p));
  if (seat) u.searchParams.set(FOR, seat);
  else if (seat === null) u.searchParams.delete(FOR);
  return u;
};
/**
 * Where somebody's been sent, from that moment till the page has the address too. The router hands a new address over in its own time, and what's been read comes in at once: a winner taken back was gone
 * from a page that still said "winner", which sent them to their ballot and wrote over where they were going. So where they're going is known here first, and the address catches up.
 */
let going: string | null = null;
const told = new Set<() => void>();
const tell = (to: string | null) => { if (to !== going) { going = to; told.forEach((f) => f()); } };
const hear = (f: () => void) => {
  // (Back to another page altogether: this one stays as it was till it's gone.)
  const on = window.location.pathname, moved = () => tell(window.location.pathname === on ? window.location.href : null);
  told.add(f);
  window.addEventListener("popstate", moved);
  return () => { told.delete(f); window.removeEventListener("popstate", moved); };
};
const sent = () => going;
const nowhere = () => null;
const write = (how: "pushState" | "replaceState", to: URL) => { tell(to.href); window.history[how](null, "", to); };

/** To the page that asks who it's for, from a sheet that's over the ballot. */
export const toHere = () => write("pushState", addressOf({ at: "here" }, null));

interface Entries { currentEntry: { index: number } | null; entries(): { url: string | null }[] }
/** The page Back would go to. */
const behind = (): string | null => { const nav = (window as unknown as { navigation?: Entries }).navigation; return nav?.currentEntry ? (nav.entries()[nav.currentEntry.index - 1]?.url ?? null) : null; };

/** A tap a moment after one that changed the page is the same tap: it never lands on what's just come up under the finger. */
let until = 0;
export const settle = (ms = 400) => { until = performance.now() + ms; };
export const settling = (e: { timeStamp: number }) => e.timeStamp < until;

export function usePlace() {
  const has = useSearchParams(), to = useSyncExternalStore(hear, sent, nowhere);
  // (It's caught up; or they've left.)
  useEffect(() => { const now = new URL(window.location.href).searchParams; if (now.get(PARAM) === has.get(PARAM) && now.get(FOR) === has.get(FOR)) tell(null); }, [has]);
  useEffect(() => () => tell(null), []);
  const params = to ? new URL(to).searchParams : has;
  const place = placeOf(params.get(PARAM));
  /** On to another, with this one behind it. Where you've just come from is Back, so the phone's own Back never goes round in a ring. */
  const go = useCallback((at: string, id?: string) => {
    settle();
    const to = addressOf({ at, id });
    if (behind() === to.href) window.history.back();
    else write("pushState", to);
  }, []);
  /** Another in this one's place. */
  const instead = useCallback((at: string, id?: string) => write("replaceState", addressOf({ at, id })), []);
  /** Out to the one it's in: Back, where that's where you came from. */
  const up = useCallback((at: string, id?: string) => {
    settle();
    const to = addressOf({ at, id });
    if (behind() === to.href) window.history.back();
    else write("replaceState", to);
  }, []);
  /** Back to whichever page of it this was opened from; `at`, where there isn't one behind. */
  const back = useCallback((at: string) => {
    settle();
    const was = behind(), here = window.location.pathname;
    if (was && new URL(was).pathname === here && new URL(was).searchParams.has(PARAM)) window.history.back();
    else write("replaceState", addressOf({ at }));
  }, []);
  /** Into somebody else's hands (their seat), or back in yours (null). Handed back, theirs isn't a Back away. */
  const hand = useCallback((seat: string | null, at: string, id?: string) => {
    settle();
    write(seat ? "pushState" : "replaceState", addressOf({ at, id }, seat));
  }, []);
  return { place, seat: params.get(FOR), go, instead, up, back, hand };
}
