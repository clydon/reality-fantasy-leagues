"use client";

import { Suspense, useLayoutEffect, type ReactNode } from "react";
import { ThemeSync, useAppearance } from "./appearance";
import { NavMotion } from "./nav";
import { QuietAhead } from "./ahead";
import { TuneIn } from "./tune-in";
import { ToastHost } from "./ui/toast";
import { PageLock } from "./ui/busy";
import { WatchReturn } from "./show/watch-return";
import { ShowAsk } from "./sports/show-ask";

// The new design's frame (docs/PLAN-new-design.md step 0c), around every one of its routes: the phone column
// (new.css), the theme (Night, Studio or Match phone, step 15 part 4: appearance.tsx; drawn on <html> before the first paint by
// the boot script, so sheets outside the column match, and classic's own theme is back on the full reload that switches
// designs), the toast, the way back into a watch along you've stepped out of (show/watch-return.tsx), and the navigation motion.
//
// The screen that moves on a navigation is the view transition's root snapshot (nav.tsx). React leaves the root
// out of a transition unless <html> already has a view-transition-name of its own (it cancels it otherwise, and
// only <ViewTransition> boundaries animate), so the shell names it. check-new-shell.js asserts the root moves, so a
// React upgrade that changes this shows up there.

export function NewShell({ children }: { children: ReactNode }) {
  useAppearance();
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.style.viewTransitionName = "root";
    return () => {
      html.style.viewTransitionName = "";
    };
  }, []);
  return (
    <div className="nd">
      {children}
      <ToastHost />
      {/* Busy buttons: a waited write holds the page until it settles (ui/busy.tsx). */}
      <PageLock />
      {/* BACKLOG 471: Show the score asks first where it would lock in a game at your own pace (sports/show-ask.tsx). */}
      <ShowAsk />
      <Suspense fallback={null}>
        <WatchReturn />
      </Suspense>
      <NavMotion />
      <QuietAhead />
      <TuneIn />
      <ThemeSync />
    </div>
  );
}
