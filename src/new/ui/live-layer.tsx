"use client";

import { useEffect } from "react";

/** How many are up: one can open over another as it goes. */
let up = 0;

/** The live view's frame, a show's (src/new/show/watch-along.tsx) and a sport's (src/new/sports/live-view.tsx): over everything,
 *  like a player's screen: you're watching TV. The page under it is held still (globals.css, html[data-watching]): with nothing left to scroll in the
 *  talk, a finger there scrolled that page instead, its scroll bar moving over words that didn't (1175). */
export function Layer({ children, className = "", label = "Watch along" }: { children: React.ReactNode; className?: string; label?: string }) {
  useEffect(() => {
    up++;
    document.documentElement.dataset.watching = "";
    return () => {
      if (!--up) delete document.documentElement.dataset.watching;
    };
  }, []);
  return (
    <div role="dialog" aria-modal="true" aria-label={label} data-watch-along className={`dark nd-fixed-x nd-wa-in fixed inset-y-0 z-[72] flex flex-col overflow-hidden bg-[#0b0a10] text-foreground ${className}`}>
      {children}
    </div>
  );
}
