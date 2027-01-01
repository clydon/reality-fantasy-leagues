"use client";

// Where somebody is in a ballot: one page of it at a time, in the address (`?b=`), so the phone's Back goes from one to the last and a link opens on any of them. Its sheets have Back of their own
// (ui/sheet-history.ts).
// `&for=<seat>`: this phone's in the hands of somebody typed in on it (pass.tsx), and every page of it is theirs till it's handed back.
// A game played with films has your-ballot as well (your films), and: deal   film.<key>   award.<award>
//   here (who's it for?)   handed   your-ballot   pick.<award>   youre-in   friend.<seat>   tell.<award>   winner.<award>   covered   end   awards   send
import { useCallback } from "react";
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
/** To the page that asks who it's for, from a sheet that's over the ballot. */
export const toHere = () => window.history.pushState(null, "", addressOf({ at: "here" }, null));

interface Entries { currentEntry: { index: number } | null; entries(): { url: string | null }[] }
/** The page Back would go to. */
const behind = (): string | null => { const nav = (window as unknown as { navigation?: Entries }).navigation; return nav?.currentEntry ? (nav.entries()[nav.currentEntry.index - 1]?.url ?? null) : null; };

/** A tap a moment after one that changed the page is the same tap: it never lands on what's just come up under the finger. */
let until = 0;
export const settle = (ms = 400) => { until = performance.now() + ms; };
export const settling = (e: { timeStamp: number }) => e.timeStamp < until;

export function usePlace() {
  const params = useSearchParams();
  const place = placeOf(params.get(PARAM));
  /** On to another, with this one behind it. Where you've just come from is Back, so the phone's own Back never goes round in a ring. */
  const go = useCallback((at: string, id?: string) => {
    settle();
    const to = addressOf({ at, id });
    if (behind() === to.href) window.history.back();
    else window.history.pushState(null, "", to);
  }, []);
  /** Another in this one's place. */
  const instead = useCallback((at: string, id?: string) => window.history.replaceState(null, "", addressOf({ at, id })), []);
  /** Out to the one it's in: Back, where that's where you came from. */
  const up = useCallback((at: string, id?: string) => {
    settle();
    const to = addressOf({ at, id });
    if (behind() === to.href) window.history.back();
    else window.history.replaceState(null, "", to);
  }, []);
  /** Back to whichever page of it this was opened from; `at`, where there isn't one behind. */
  const back = useCallback((at: string) => {
    settle();
    const was = behind(), here = window.location.pathname;
    if (was && new URL(was).pathname === here && new URL(was).searchParams.has(PARAM)) window.history.back();
    else window.history.replaceState(null, "", addressOf({ at }));
  }, []);
  /** Into somebody else's hands (their seat), or back in yours (null). Handed back, theirs isn't a Back away. */
  const hand = useCallback((seat: string | null, at: string, id?: string) => {
    settle();
    window.history[seat ? "pushState" : "replaceState"](null, "", addressOf({ at, id }, seat));
  }, []);
  return { place, seat: params.get(FOR), go, instead, up, back, hand };
}
