"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { isWatchPage } from "@/lib/resume-page";
import { airedAt, timeOf } from "../clock";
import { useOutbox } from "../outbox";
import { useAway } from "./away";

// No signal, said once, at the foot of any page: since when what's on it is, and that what you've picked is still to go. One quiet strip on top of whatever holds the bottom of the screen (a tab bar, a
// chat's box), with room left for it under the page (globals.css), moving nothing and taking no tap: there's nothing for anybody to do about it. A watch along has its own (ui/signal.tsx), where the clock's still going.

/** Not said for a page that turns out to have a signal after all (the phone just woken, one network left for another): the kept app is up for a second, and freshens. */
const SURE_MS = 1_500;

/** What each kind of page is really about, so the time said is that one's and not some small part's that hasn't been read in a week. */
const MAIN: [RegExp, string[]][] = [
  [/^\/(home|games)/, ["home"]],
  [/^\/chat|\/chat$/, ["one-chat"]],
  [/\/game\//, ["games", "game"]],
  [/\/episodes$/, ["record", "episodes"]],
  [/\/cast/, ["every-stat", "stats"]],
  [/^\/show\//, ["games", "episodes"]],
];
function from(qc: QueryClient, path: string): number | null {
  const main = MAIN.find(([at]) => at.test(path))?.[1] ?? [];
  const on = qc.getQueryCache().getAll().filter((q) => q.getObserversCount() > 0 && q.state.data !== undefined && q.state.dataUpdatedAt > 0);
  const of = on.filter((q) => main.includes(String(q.queryKey[1])));
  return of.length ? Math.min(...of.map((q) => q.state.dataUpdatedAt)) : null;
}

/** "9:40 PM", with its day where that isn't today. */
const since = (t: number) => (new Date(t).toDateString() === new Date().toDateString() ? timeOf(t) : airedAt(t));

/** How far up what's fixed along the bottom comes: a bar at the very bottom, and one standing on that. */
function foot(skip: Element | null): number {
  const h = window.innerHeight;
  const bars = [...document.querySelectorAll(".nd-fixed-x")].filter((el) => el !== skip && !el.closest("[role=dialog], [role=status]") && getComputedStyle(el).position === "fixed" && getComputedStyle(el).visibility !== "hidden").map((el) => el.getBoundingClientRect());
  let top = h;
  for (let r; (r = bars.find((b) => b.height > 0 && b.height < h / 2 && b.top < top - 1 && b.bottom >= top - 2 && b.bottom <= top + 2)); ) top = r.top;
  return Math.round(h - top);
}

export function NoSignalLine() {
  const { lost } = useAway();
  const watching = isWatchPage(`?${useSearchParams()}`);
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!lost) return;
    const t = setTimeout(() => setSure(true), SURE_MS);
    return () => (clearTimeout(t), setSure(false));
  }, [lost]);
  return lost && sure && !watching ? <Line /> : null;
}

function Line() {
  const qc = useQueryClient();
  const path = usePathname();
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ lift: number; from: number | null }>({ lift: 0, from: null });
  const { all } = useOutbox();
  const n = new Set(all.filter((e) => e.kind === "pick").map((e) => e.slot ?? e.key)).size;
  // The page under it settles after it's drawn (its bar, its reads put back), and changes as they move about.
  useLayoutEffect(() => {
    const look = () => {
      const next = { lift: foot(box.current), from: from(qc, path) };
      setAt((was) => (was.lift === next.lift && was.from === next.from ? was : next));
    };
    look();
    const t = setInterval(look, 400);
    return () => clearInterval(t);
  }, [qc, path]);
  const text = n ? (n === 1 ? "No signal. Your pick goes when you’re back" : `No signal. Your ${n} picks go when you’re back`) : at.from ? `No signal. This is from ${since(at.from)}` : "No signal";
  return (
    <div
      ref={box}
      role="status"
      data-no-signal={n || ""}
      data-toast-floor
      className="nd-fixed-x pointer-events-none fixed z-[26] flex min-h-7 items-center justify-center bg-secondary px-4 py-1 text-center text-detail font-semibold leading-tight text-foreground"
      style={at.lift ? { bottom: at.lift } : { bottom: 0, paddingBottom: "calc(4px + env(safe-area-inset-bottom, 0px))" }}
    >
      {text}
    </div>
  );
}
